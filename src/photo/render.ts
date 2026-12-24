import { applyFx } from '../lib/fx.ts'
import { isNeutral } from '../lib/store.ts'
import type { Layer, PhotoDoc, Point, ShapeLayer, TextLayer } from '../lib/types.ts'
import { getRaster } from './rasters.ts'

const measure = document.createElement('canvas').getContext('2d')!
const rtl = (s: string) => /^[^A-Za-z\u0590-\u08FF]*[\u0590-\u08FF]/.test(s)

function setFont(ctx: CanvasRenderingContext2D, l: TextLayer) {
  ctx.font = `${l.italic ? 'italic ' : ''}${l.weight} ${l.size}px ${l.font}`
  ctx.letterSpacing = `${l.spacing}px`
  ctx.textBaseline = 'middle'
}

export function layerSize(l: Layer): { w: number; h: number } {
  if (l.type === 'image') {
    const r = getRaster(l.raster)
    return { w: r?.width ?? 1, h: r?.height ?? 1 }
  }
  if (l.type === 'shape') return { w: l.w, h: l.h }
  if (l.type === 'adjustment') return { w: 0, h: 0 }
  setFont(measure, l)
  const lines = l.text.split('\n')
  return { w: Math.max(l.size / 2, ...lines.map((s) => measure.measureText(s).width)), h: lines.length * l.size * l.lineHeight }
}

/** Layer space (centred on the layer) to document space. */
export const layerMatrix = (l: Layer) => new DOMMatrix().translate(l.x, l.y).rotate(l.rotation).scale(l.scaleX, l.scaleY)

export const toLayer = (l: Layer, p: Point): Point => layerMatrix(l).inverse().transformPoint(p)

/** How far a text's shadow, outline and plate reach past its own box. */
const textPad = (l: TextLayer) =>
  Math.max(l.box ? l.size * 0.35 : 0, l.outline ? ((l.outlineWidth ?? 8) / 100) * l.size : 0) +
  (l.shadow ? l.shadowBlur * 2 + Math.max(Math.abs(l.shadowX), Math.abs(l.shadowY)) : 0)

function drawText(ctx: CanvasRenderingContext2D, l: TextLayer, w: number, h: number) {
  setFont(ctx, l)
  ctx.fillStyle = l.color
  ctx.textAlign = l.align
  if (l.shadow) {
    // Canvas shadows ignore the transform, so scale them to match by hand
    const m = ctx.getTransform()
    const k = Math.hypot(m.a, m.b)
    const o = new DOMPoint(l.shadowX, l.shadowY, 0, 0).matrixTransform(m)
    ctx.shadowColor = l.shadowColor
    ctx.shadowBlur = l.shadowBlur * k
    ctx.shadowOffsetX = o.x
    ctx.shadowOffsetY = o.y
  }
  const x = { left: -w / 2, center: 0, right: w / 2 }[l.align]
  const lines = (put: 'fillText' | 'strokeText') => l.text.split('\n').forEach((line, i) => {
    ctx.direction = rtl(line) ? 'rtl' : 'ltr'
    ctx[put](line, x, -h / 2 + (i + 0.5) * l.size * l.lineHeight)
  })
  // Only the backmost part casts the shadow
  if (l.box) {
    ctx.fillStyle = l.box
    ctx.beginPath()
    ctx.roundRect(-w / 2 - l.size * 0.35, -h / 2 - l.size * 0.1, w + l.size * 0.7, h + l.size * 0.2, l.size * 0.25)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = l.color
  }
  if (l.outline) {
    ctx.strokeStyle = l.outline
    ctx.lineJoin = 'round'
    ctx.lineWidth = ((l.outlineWidth ?? 8) / 50) * l.size // half of it is hidden under the letters
    lines('strokeText')
    ctx.shadowColor = 'transparent'
  }
  lines('fillText')
  ctx.shadowColor = 'transparent'
}

function drawShape(ctx: CanvasRenderingContext2D, l: ShapeLayer) {
  ctx.beginPath()
  if (l.shape === 'ellipse') ctx.ellipse(0, 0, l.w / 2, l.h / 2, 0, 0, Math.PI * 2)
  else ctx.roundRect(-l.w / 2, -l.h / 2, l.w, l.h, l.radius)
  ctx.fillStyle = l.fill
  ctx.fill()
  if (l.strokeWidth > 0) {
    ctx.strokeStyle = l.stroke
    ctx.lineWidth = l.strokeWidth
    ctx.stroke()
  }
}

function drawContent(ctx: CanvasRenderingContext2D, l: Layer, w: number, h: number) {
  if (l.type === 'image') {
    const r = getRaster(l.raster)
    if (r) ctx.drawImage(r, -w / 2, -h / 2)
  } else if (l.type === 'text') drawText(ctx, l, w, h)
  else if (l.type === 'shape') drawShape(ctx, l)
}

let scratch: HTMLCanvasElement | null = null

/** Draws the document into ctx, whose canvas must be doc.w by doc.h. */
export function renderPhoto(ctx: CanvasRenderingContext2D, doc: PhotoDoc) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, doc.w, doc.h)
  for (const l of doc.layers) {
    if (!l.visible || l.opacity <= 0) continue
    ctx.save()
    ctx.globalAlpha = l.opacity
    ctx.globalCompositeOperation = l.blend
    if (l.type === 'adjustment') {
      if (!isNeutral(l.fx)) {
        // Replace the backdrop outright, or stay inside it: drawing on top would thicken soft edges
        if (l.blend === 'source-over') ctx.globalCompositeOperation = l.opacity === 1 ? 'copy' : 'source-atop'
        ctx.drawImage(applyFx(ctx.canvas, doc.w, doc.h, l.fx), 0, 0)
      }
    } else {
      const { w, h } = layerSize(l)
      ctx.setTransform(layerMatrix(l))
      if (isNeutral(l.fx)) drawContent(ctx, l, w, h)
      else {
        // Room for blur, shadow and outline to spread past the layer's own box
        const pad = Math.ceil(l.fx.blur * 3 + (l.type === 'text' ? textPad(l) : 0) + (l.type === 'shape' ? l.strokeWidth : 0))
        // Text and shapes are vectors: rasterise at their on-canvas size to stay sharp
        const k = l.type === 'image' ? 1 : Math.min(4, 8192 / (Math.max(w, h) + pad * 2), Math.max(1, Math.abs(l.scaleX), Math.abs(l.scaleY)))
        const W = Math.max(1, Math.ceil((w + pad * 2) * k))
        const H = Math.max(1, Math.ceil((h + pad * 2) * k))
        scratch ??= document.createElement('canvas')
        scratch.width = W
        scratch.height = H
        const g = scratch.getContext('2d')!
        g.setTransform(k, 0, 0, k, W / 2, H / 2)
        drawContent(g, l, w, h)
        ctx.drawImage(applyFx(scratch, W, H, { ...l.fx, blur: l.fx.blur * k }), -W / 2 / k, -H / 2 / k, W / k, H / k)
      }
    }
    ctx.restore()
  }
}

export function flatten(doc: PhotoDoc, background?: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = doc.w
  c.height = doc.h
  const ctx = c.getContext('2d')!
  renderPhoto(ctx, doc)
  if (background) {
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = background
    ctx.fillRect(0, 0, doc.w, doc.h)
  }
  return c
}

const titles = new WeakMap<TextLayer, HTMLCanvasElement>()
/** A video title as a picture. Text objects are immutable, so each version is drawn once. */
export function titleCanvas(l: TextLayer): HTMLCanvasElement {
  let c = titles.get(l)
  if (!c) {
    const { w, h } = layerSize(l)
    const pad = textPad(l)
    c = document.createElement('canvas')
    c.width = Math.max(1, Math.ceil(w + pad * 2))
    c.height = Math.max(1, Math.ceil(h + pad * 2))
    const ctx = c.getContext('2d')!
    ctx.translate(c.width / 2, c.height / 2)
    drawText(ctx, l, w, h)
    titles.set(l, c)
  }
  return c
}
