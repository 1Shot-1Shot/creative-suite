import { getMedia, importFiles } from '../lib/assets.ts'
import { currentLayer, doc, editPhoto, get, NEUTRAL_FX, patchLayer, set, toast } from '../lib/store.ts'
import type { AdjustmentLayer, Asset, ImageLayer, Layer, Point, ShapeLayer, TextLayer } from '../lib/types.ts'
import { isTouch } from '../ui/device.ts'
import { hebrew } from '../ui/i18n.ts'
import { createRaster, getRaster } from './rasters.ts'
import { flatten, layerMatrix } from './render.ts'

const base = (name: string) => {
  const { w, h } = doc().photo
  return {
    id: crypto.randomUUID(), name, visible: true, locked: false, opacity: 1, blend: 'source-over' as const,
    x: w / 2, y: h / 2, scaleX: 1, scaleY: 1, rotation: 0, fx: NEUTRAL_FX,
  }
}

/** Inserts above the selected layer and selects it. */
export function addLayer(l: Layer, label: string, key?: string) {
  const at = doc().photo.layers.findIndex((x) => x.id === get().layerId)
  editPhoto(label, (p) => ({ ...p, layers: p.layers.toSpliced(at < 0 ? p.layers.length : at + 1, 0, l) }), key)
  set({ layerId: l.id })
}

const MAX_SIDE = 8192
const MAX_AREA = isTouch ? 16e6 : Infinity // iPhones refuse larger canvases
export function addImage(a: Asset, at?: Point) {
  const { img } = getMedia(a.id)
  if (!img) return toast('Only images can be placed in Photo Studio')
  const k = Math.min(1, MAX_SIDE / Math.max(a.w, a.h), Math.sqrt(MAX_AREA / (a.w * a.h)))
  const w = Math.max(1, Math.round(a.w * k))
  const h = Math.max(1, Math.round(a.h * k))
  if (!doc().photo.layers.length) editPhoto('Open image', (p) => ({ ...p, w, h, selection: null }), 'open')
  const p = doc().photo
  const fit = Math.min(1, p.w / w, p.h / h)
  const l: ImageLayer = { ...base(a.name), type: 'image', raster: createRaster(w, h, img).id, scaleX: fit, scaleY: fit, ...at }
  addLayer(l, p.layers.length ? 'Place image' : 'Open image', 'open')
}

export function addPaintLayer(): ImageLayer {
  const { w, h } = doc().photo
  const l: ImageLayer = { ...base('Paint'), type: 'image', raster: createRaster(w, h).id }
  addLayer(l, 'New layer')
  return l
}
export const addAdjustment = () =>
  addLayer({ ...base('Adjustment'), type: 'adjustment' } satisfies AdjustmentLayer, 'New adjustment layer')

export function newText(at: Point, size: number): TextLayer {
  return {
    ...base('Text'), ...at, type: 'text', text: hebrew ? 'הטקסט שלך' : 'Your text', font: 'Arial, sans-serif', size: Math.round(size),
    weight: 700, italic: false, align: 'center', color: '#ffffff', spacing: 0, lineHeight: 1.2,
    shadow: false, shadowColor: '#000000', shadowBlur: 12, shadowX: 4, shadowY: 4,
  }
}
export const addText = (at: Point) => addLayer(newText(at, doc().photo.h / 10), 'Add text')
export function newShape(shape: ShapeLayer['shape']): ShapeLayer {
  return { ...base(shape === 'rect' ? 'Rectangle' : 'Ellipse'), type: 'shape', shape, w: 1, h: 1, fill: get().brush.color, stroke: '#ffffff', strokeWidth: 0, radius: 0 }
}

export function moveLayer(id: string, to: number) {
  editPhoto('Reorder layers', (p) => {
    const from = p.layers.findIndex((l) => l.id === id)
    if (from < 0 || from === to || to < 0 || to >= p.layers.length) return p
    return { ...p, layers: p.layers.toSpliced(from, 1).toSpliced(to, 0, p.layers[from]) }
  })
}

export function deleteLayer() {
  const l = currentLayer()
  if (!l) return
  if (l.locked) return toast('This layer is locked')
  const { layers } = doc().photo
  const i = layers.indexOf(l)
  editPhoto('Delete layer', (p) => ({ ...p, layers: p.layers.filter((x) => x.id !== l.id) }))
  set({ layerId: (layers[i - 1] ?? layers[i + 1])?.id ?? null })
}

export function tracePath(ctx: CanvasRenderingContext2D, pts: Point[]) {
  ctx.beginPath()
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.closePath()
}

/** Copies an image layer's pixels and returns a context that accepts document coordinates. */
export function editPixels(l: ImageLayer, label: string, key?: string) {
  const old = getRaster(l.raster)
  if (!old) return null
  const { id, ctx } = createRaster(old.width, old.height, old)
  patchLayer(l.id, { raster: id }, label, key)
  ctx.setTransform(new DOMMatrix().translate(old.width / 2, old.height / 2).multiply(layerMatrix(l).inverse()))
  const { selection } = doc().photo
  if (selection) {
    tracePath(ctx, selection)
    ctx.clip()
  }
  return ctx
}

export function editablePixels(): ImageLayer | null {
  const l = currentLayer()
  if (l?.type !== 'image') toast('Select an image or paint layer first')
  else if (l.locked) toast('This layer is locked')
  else if (!l.visible) toast('This layer is hidden')
  else return l
  return null
}

export function fillSelection(erase: boolean) {
  const { selection } = doc().photo
  const l = selection && editablePixels()
  const ctx = l && editPixels(l, erase ? 'Clear selection' : 'Fill selection')
  if (!ctx) return
  ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over'
  ctx.fillStyle = get().brush.color
  tracePath(ctx, selection)
  ctx.fill()
}

/** Ctrl+J: the selected pixels become a new layer, or the whole layer is duplicated. */
export function duplicateLayer() {
  const l = currentLayer()
  if (!l) return
  const copy: Layer = { ...l, id: crypto.randomUUID(), name: `${l.name} copy`, locked: false }
  const { selection } = doc().photo
  const src = l.type === 'image' && selection && getRaster(l.raster)
  if (src && copy.type === 'image') {
    const { id, ctx } = createRaster(src.width, src.height)
    const toRaster = new DOMMatrix().translate(src.width / 2, src.height / 2).multiply(layerMatrix(l).inverse())
    tracePath(ctx, selection.map((p) => toRaster.transformPoint(p)))
    ctx.clip()
    ctx.drawImage(src, 0, 0)
    copy.raster = id
  }
  addLayer(copy, src ? 'Layer via copy' : 'Duplicate layer')
}

export const setSelection = (selection: Point[] | null, key?: string) =>
  editPhoto(selection ? 'Select' : 'Deselect', (p) => (p.selection === selection ? p : { ...p, selection }), key)

export function crop(x: number, y: number, w: number, h: number) {
  const { photo } = doc()
  const x0 = Math.max(0, Math.round(x))
  const y0 = Math.max(0, Math.round(y))
  const cw = Math.min(photo.w, Math.round(x + w)) - x0
  const ch = Math.min(photo.h, Math.round(y + h)) - y0
  if (cw < 1 || ch < 1) return
  editPhoto('Crop', (p) => ({
    w: cw, h: ch, selection: null,
    layers: p.layers.map((l) => ({ ...l, x: l.x - x0, y: l.y - y0 })), // pixels outside the frame are kept
  }))
}

/** Turns the whole picture a quarter clockwise, or mirrors it left to right. */
export function turnPhoto(mirror: boolean) {
  const level = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180
  editPhoto(mirror ? 'Mirror' : 'Rotate', (p) => ({
    w: mirror ? p.w : p.h, h: mirror ? p.h : p.w, selection: null,
    layers: p.layers.map((l) => mirror
      ? { ...l, x: p.w - l.x, rotation: level(-l.rotation), scaleX: l.type === 'text' ? l.scaleX : -l.scaleX } // text stays readable
      : { ...l, x: p.h - l.y, y: l.x, rotation: level(l.rotation + 90) }),
  }))
}

export function sendToBin() {
  flatten(doc().photo).toBlob((b) => {
    if (!b) return toast('The image is too large to capture')
    const n = get().assets.filter((a) => a.name.startsWith('Composition')).length + 1
    importFiles([new File([b], `Composition ${n}.png`, { type: 'image/png' })]).then(() => toast(`Composition ${n} added to the bin`))
  })
}
