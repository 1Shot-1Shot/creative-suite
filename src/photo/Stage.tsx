import { Brush, Circle, Crop, Eraser, FlipHorizontal2, FolderInput, Lasso, Maximize, Minus, MousePointer2, Pipette, Plus, RotateCw, Smile, Square, SquareDashed, Type, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { currentLayer, doc, get, jump, patchLayer, set, toast, usePhoto, useStore, type PhotoTool } from '../lib/store.ts'
import type { Layer, Point } from '../lib/types.ts'
import { ASSET_MIME } from '../ui/AssetBin.tsx'
import { Stickers } from '../ui/Extras.tsx'
import { Icon, Slider } from '../ui/controls.tsx'
import { isPhone, isTouch, setSheet, usePhone } from '../ui/device.ts'
import { textDir, tr } from '../ui/i18n.ts'
import { addImage, addLayer, addPaintLayer, addText, crop, editablePixels, editPixels, fillSelection, newShape, sendToBin, setSelection, turnPhoto } from './actions.ts'
import { fitRatio, moveBox, resizeBox, type Box } from './cropbox.ts'
import { getRaster } from './rasters.ts'
import { layerMatrix, layerSize, renderPhoto, toLayer } from './render.ts'

const TOOLS: [PhotoTool, string, LucideIcon][] = [
  ['move', 'Move / Transform (V)', MousePointer2], ['marquee', 'Marquee select (M)', SquareDashed], ['lasso', 'Lasso select (L)', Lasso],
  ['crop', 'Crop (C)', Crop], ['eyedropper', 'Eyedropper (I)', Pipette], ['brush', 'Brush (B)', Brush], ['eraser', 'Eraser (E)', Eraser],
  ['text', 'Text (T)', Type], ['rect', 'Rectangle (U)', Square], ['ellipse', 'Ellipse (O)', Circle],
]
type Gesture = { move?: (p: Point, e: PointerEvent) => void; up?: () => void }

const box = (a: Point, b: Point, square: boolean): Box => {
  let [w, h] = [b.x - a.x, b.y - a.y]
  if (square) {
    const s = Math.max(Math.abs(w), Math.abs(h))
    ;[w, h] = [Math.sign(w || 1) * s, Math.sign(h || 1) * s]
  }
  return { x: Math.min(a.x, a.x + w), y: Math.min(a.y, a.y + h), w: Math.abs(w), h: Math.abs(h) }
}
const corners = ({ x, y, w, h }: Box): Point[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]
const CROPS: [string, number | null][] = [['Free', null], ['1:1', 1], ['4:5', 4 / 5], ['9:16', 9 / 16], ['16:9', 16 / 9], ['3:4', 3 / 4], ['4:3', 4 / 3]]
const HANDLES = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] as const

function hit(p: Point): Layer | undefined {
  return doc().photo.layers.findLast((l) => {
    if (!l.visible || l.locked || l.type === 'adjustment') return false
    const { w, h } = layerSize(l)
    const q = toLayer(l, p)
    if (Math.abs(q.x) > w / 2 || Math.abs(q.y) > h / 2) return false
    if (l.type !== 'image') return true
    // Transparent pixels do not count, or a paint layer would cover everything below it
    return getRaster(l.raster)!.getContext('2d')!.getImageData(Math.min(w - 1, q.x + w / 2), Math.min(h - 1, q.y + h / 2), 1, 1).data[3] > 0
  })
}

function moveGesture(l: Layer, from: Point): Gesture {
  return {
    move: (p, e) => {
      let [dx, dy] = [p.x - from.x, p.y - from.y]
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0)
      patchLayer(l.id, { x: l.x + dx, y: l.y + dy }, 'Move', 'transform')
    },
  }
}
function rotateGesture(l: Layer, from: Point): Gesture {
  const angle = (p: Point) => (Math.atan2(p.y - l.y, p.x - l.x) * 180) / Math.PI
  return {
    move: (p, e) => {
      let r = l.rotation + angle(p) - angle(from)
      if (e.shiftKey) r = Math.round(r / 15) * 15
      patchLayer(l.id, { rotation: ((((r + 180) % 360) + 360) % 360) - 180 }, 'Rotate', 'transform')
    },
  }
}
/** The opposite corner or edge stays put. Corners keep proportions unless Shift is held. */
function scaleGesture(l: Layer, hx: number, hy: number): Gesture {
  const { w, h } = layerSize(l)
  const rot = new DOMMatrix().rotate(l.rotation)
  const back = new DOMMatrix().rotate(-l.rotation)
  const off = rot.transformPoint({ x: (hx * w * l.scaleX) / 2, y: (hy * h * l.scaleY) / 2 })
  const anchor = { x: l.x - off.x, y: l.y - off.y }
  const safe = (v: number) => (Math.abs(v) < 0.01 ? 0.01 * Math.sign(v || 1) : v)
  return {
    move: (p, e) => {
      const v = back.transformPoint({ x: p.x - anchor.x, y: p.y - anchor.y })
      let sx = hx ? safe((v.x * hx) / w) : l.scaleX
      let sy = hy ? safe((v.y * hy) / h) : l.scaleY
      if (hx && hy && !e.shiftKey) {
        const k = Math.max(sx / l.scaleX, sy / l.scaleY)
        sx = safe(l.scaleX * k)
        sy = safe(l.scaleY * k)
      }
      const c = rot.transformPoint({ x: (hx * w * sx) / 2, y: (hy * h * sy) / 2 })
      patchLayer(l.id, { scaleX: sx, scaleY: sy, x: anchor.x + c.x, y: anchor.y + c.y }, 'Scale', 'transform')
    },
  }
}

function brushGesture(from: Point, erase: boolean, redraw: () => void): Gesture {
  if (!erase && currentLayer()?.type !== 'image') addPaintLayer()
  const l = editablePixels()
  const ctx = l && editPixels(l, erase ? 'Eraser' : 'Brush')
  if (!ctx) return {}
  const { size, hardness, color } = get().brush
  const tip = document.createElement('canvas')
  const d = (tip.width = tip.height = Math.max(2, Math.ceil(size)))
  const t = tip.getContext('2d')!
  const g = t.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2)
  g.addColorStop(0, color)
  g.addColorStop(Math.min(hardness / 100, 1 - 1 / d), color)
  g.addColorStop(1, `${color}00`)
  t.fillStyle = g
  t.fillRect(0, 0, d, d)
  if (erase) ctx.globalCompositeOperation = 'destination-out'
  const stamp = (p: Point) => ctx.drawImage(tip, p.x - size / 2, p.y - size / 2, size, size)
  const gap = Math.max(0.5, size * 0.08)
  let last = from
  stamp(from)
  redraw()
  return {
    move: (p) => {
      const len = Math.hypot(p.x - last.x, p.y - last.y)
      const n = Math.floor(len / gap)
      const [ux, uy] = [(p.x - last.x) / len, (p.y - last.y) / len]
      for (let i = 0; i < n; i++) stamp((last = { x: last.x + ux * gap, y: last.y + uy * gap }))
      if (n) redraw()
    },
  }
}

export function Stage() {
  const photo = usePhoto()
  const tool = useStore((s) => s.tool)
  const layerId = useStore((s) => s.layerId)
  const brush = useStore((s) => s.brush)
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const cursor = useRef<SVGCircleElement>(null)
  const gesture = useRef<Gesture>({})
  const queued = useRef(0)
  const [zoom, rawZoom] = useState(0.5)
  const phone = usePhone()
  const fitted = useRef(true)
  const fingers = useRef(new Map<number, Point>())
  const pinch = useRef<{ dist: number; zoom: number; doc: Point; mid: Point } | null>(null)
  const beforeTouch = useRef(0)
  const [cropBox, setCropBox] = useState<Box | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)

  const setZoom = useCallback((f: (z: number) => number) => {
    fitted.current = false
    rawZoom((z) => Math.min(16, Math.max(0.02, f(z))))
  }, [])

  const redraw = useCallback(() => {
    queued.current ||= requestAnimationFrame(() => {
      queued.current = 0
      const c = canvas.current
      if (!c) return
      try {
        renderPhoto(c.getContext('2d')!, doc().photo)
      } catch (e) {
        toast((e as Error).message)
      }
    })
  }, [])
  useLayoutEffect(redraw, [photo, redraw])
  useEffect(() => () => { cancelAnimationFrame(queued.current); queued.current = 0 }, [])

  const fit = useCallback(() => {
    const { clientWidth: w, clientHeight: h } = view.current!
    const p = doc().photo
    const gap = isPhone() ? 24 : 60
    fitted.current = true
    rawZoom(Math.max(0.02, Math.min(4, (w - gap) / p.w, (h - gap) / p.h)))
  }, [])
  useLayoutEffect(fit, [photo.w, photo.h, fit])
  // Follow the window, a rotated phone or an opened sheet, unless the user chose a zoom
  useEffect(() => {
    const ro = new ResizeObserver(() => { if (fitted.current) fit() })
    ro.observe(view.current!)
    return () => ro.disconnect()
  }, [fit])
  // Keeps the point between two fingers under them as the canvas grows or moves
  const holdPinch = useCallback(() => {
    const p = pinch.current
    if (!p) return
    const r = canvas.current!.getBoundingClientRect()
    view.current!.scrollLeft += r.left + (p.doc.x / doc().photo.w) * r.width - p.mid.x
    view.current!.scrollTop += r.top + (p.doc.y / doc().photo.h) * r.height - p.mid.y
  }, [])
  useLayoutEffect(holdPinch, [zoom, holdPinch])
  const cropping = tool === 'crop' && photo.layers.length > 0
  useEffect(() => {
    setRatio(null)
    setCropBox(cropping ? { x: 0, y: 0, w: photo.w, h: photo.h } : null)
  }, [cropping, photo.w, photo.h])

  useEffect(() => {
    const el = view.current!
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault() // needs a non-passive listener, which React does not offer
      setZoom((z) => z * Math.exp(-e.deltaY * 0.0015))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [setZoom])

  const applyCrop = () => {
    if (cropBox && (cropBox.w < photo.w || cropBox.h < photo.h)) crop(cropBox.x, cropBox.y, cropBox.w, cropBox.h)
    set({ tool: 'move' })
  }
  useEffect(() => {
    if (!cropBox) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); applyCrop() }
      if (e.key === 'Escape') set({ tool: 'move' })
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  const at = (e: { clientX: number; clientY: number }): Point => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * photo.w, y: ((e.clientY - r.top) / r.height) * photo.h }
  }

  const start = (p: Point, target: Element): Gesture => {
    if (tool === 'move') {
      const handle = target.getAttribute('data-handle')
      const sel = currentLayer()
      if (handle && sel) {
        if (handle === 'rotate') return rotateGesture(sel, p)
        const [hx, hy] = handle.split(',').map(Number)
        return scaleGesture(sel, hx, hy)
      }
      const l = hit(p)
      set({ layerId: l?.id ?? null })
      return l ? moveGesture(l, p) : {}
    }
    if (tool === 'marquee' || tool === 'lasso') {
      const pts = [p]
      let moved = false
      return {
        move: (q, e) => {
          moved = true
          if (tool === 'lasso') pts.push(q)
          setSelection(tool === 'lasso' ? [...pts] : corners(box(p, q, e.shiftKey)), 'select')
        },
        up: () => { if (!moved) setSelection(null) },
      }
    }
    if (tool === 'crop') {
      if (!cropBox) return {}
      // The edge or corner within reach, else the whole frame moves
      const reach = Math.min((isTouch ? 32 : 14) / zoom, cropBox.w / 3, cropBox.h / 3)
      const side = (v: number, a: number, b: number) => (v < a + reach ? -1 : v > b - reach ? 1 : 0)
      const hx = side(p.x, cropBox.x, cropBox.x + cropBox.w)
      const hy = side(p.y, cropBox.y, cropBox.y + cropBox.h)
      return { move: (q) => setCropBox(hx || hy ? resizeBox(cropBox, hx, hy, q, ratio, photo.w, photo.h) : moveBox(cropBox, q.x - p.x, q.y - p.y, photo.w, photo.h)) }
    }
    if (tool === 'eyedropper') {
      const pick = (q: Point) => {
        const [r, g, b, a] = canvas.current!.getContext('2d')!.getImageData(q.x, q.y, 1, 1).data
        if (a) set((s) => ({ brush: { ...s.brush, color: `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}` } }))
      }
      pick(p)
      return { move: pick }
    }
    if (tool === 'text') {
      addText(p)
      set({ tool: 'move' })
      return { up: () => {
        if (isPhone()) setSheet('properties')
        setTimeout(() => (document.getElementById('text-content') as HTMLTextAreaElement | null)?.select())
      } }
    }
    if (tool === 'rect' || tool === 'ellipse') {
      const s = newShape(tool)
      let added = false
      return {
        move: (q, e) => {
          const b = box(p, q, e.shiftKey)
          const geo = { x: b.x + b.w / 2, y: b.y + b.h / 2, w: Math.max(1, b.w), h: Math.max(1, b.h) }
          if (added) patchLayer(s.id, geo, 'Add shape', 'shape')
          else addLayer({ ...s, ...geo }, 'Add shape', 'shape')
          added = true
        },
        up: () => added && set({ tool: 'move' }),
      }
    }
    return brushGesture(p, tool === 'eraser', redraw)
  }

  const spread = () => {
    const [a, b] = [...fingers.current.values()]
    return { dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  }
  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (e.pointerType === 'touch') {
      if (e.isPrimary) fingers.current.clear()
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (fingers.current.size === 1) beforeTouch.current = get().idx
      if (fingers.current.size === 2) {
        // The first finger was half of a pinch, not a stroke: take back whatever it began
        gesture.current = {}
        if (get().idx > beforeTouch.current) jump(beforeTouch.current)
        const { dist, mid } = spread()
        pinch.current = { dist, zoom, mid, doc: at({ clientX: mid.x, clientY: mid.y }) }
      }
      if (fingers.current.size > 1) return
    }
    gesture.current = start(at(e), e.target as Element)
  }
  const move = (e: RPointerEvent) => {
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current) {
      if (fingers.current.size < 2) return
      const p = pinch.current
      const { dist, mid } = spread()
      p.mid = mid
      setZoom(() => (p.zoom * dist) / p.dist)
      holdPinch()
      return
    }
    const p = at(e)
    cursor.current?.setAttribute('cx', String(p.x))
    cursor.current?.setAttribute('cy', String(p.y))
    if (!gesture.current.move) return
    const events = e.nativeEvent.getCoalescedEvents?.() ?? []
    for (const ev of tool === 'brush' || tool === 'eraser' || tool === 'lasso' ? (events.length ? events : [e.nativeEvent]) : [e.nativeEvent])
      gesture.current.move(at(ev), ev)
  }
  const up = (e: RPointerEvent) => {
    fingers.current.delete(e.pointerId)
    if (!fingers.current.size) pinch.current = null
    const g = gesture.current; gesture.current = {}
    g.up?.()
  }

  const sel = photo.layers.find((l) => l.id === layerId)
  const painting = tool === 'brush' || tool === 'eraser'
  const setBrush = (patch: Partial<typeof brush>) => set({ brush: { ...brush, ...patch } })
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex min-h-9 shrink-0 items-center gap-x-3 border-b border-line bg-panel px-3 py-1 max-md:overflow-x-auto max-md:*:shrink-0 md:flex-wrap">
        {!(phone && cropBox) && <span className="font-semibold">{tr(TOOLS.find(([t]) => t === tool)![1].replace(/ \(.\)$/, ''))}</span>}
        {(painting || tool === 'eyedropper' || tool === 'rect' || tool === 'ellipse' || photo.selection) && (
          <input type="color" aria-label="Foreground color" value={brush.color} onChange={(e) => setBrush({ color: e.target.value })} />
        )}
        {painting && (
          <>
            <div className="w-56"><Slider label="Size" min={1} max={500} reset={40} value={brush.size} onChange={(size) => setBrush({ size })} /></div>
            <div className="w-56"><Slider label="Hardness" min={0} max={100} reset={80} value={brush.hardness} onChange={(hardness) => setBrush({ hardness })} /></div>
          </>
        )}
        {photo.selection && (
          <>
            <button type="button" className="btn" onClick={() => fillSelection(false)}>{tr('Fill')}</button>
            <button type="button" className="btn" onClick={() => fillSelection(true)}>{tr('Clear')}</button>
            <button type="button" className="btn" onClick={() => {
              const [xs, ys] = [photo.selection!.map((p) => p.x), photo.selection!.map((p) => p.y)]
              const [x, y] = [Math.min(...xs), Math.min(...ys)]
              crop(x, y, Math.max(...xs) - x, Math.max(...ys) - y)
            }}>{tr('Crop to selection')}</button>
            <button type="button" className="btn" onClick={() => setSelection(null)}>{tr('Deselect')}</button>
          </>
        )}
        {cropBox && (
          <>
            <button type="button" className="btn btn-primary" onClick={applyCrop}>{tr('Apply crop')}</button>
            <button type="button" className="btn" onClick={() => set({ tool: 'move' })}>{tr('Cancel')}</button>
            <Icon icon={RotateCw} label="Rotate" onClick={() => turnPhoto(false)} />
            <Icon icon={FlipHorizontal2} label="Mirror" onClick={() => turnPhoto(true)} />
            <span className="flex gap-1">
              {CROPS.map(([name, r]) => <button type="button" key={name} aria-pressed={r === ratio} className="btn px-2.5 aria-pressed:bg-accent aria-pressed:text-black" onClick={() => { setRatio(r); if (r) setCropBox(fitRatio(photo.w, photo.h, r)) }}>{tr(name)}</button>)}
            </span>
          </>
        )}
        {tool === 'crop' && !cropBox && <span dir={textDir} className="text-dim">{tr('Add an image first')}</span>}
        <span className="ml-auto flex items-center">
          {!phone && <Icon icon={Smile} label="Stickers" popoverTarget="photo-stickers" />}
          <div id="photo-stickers" popover="auto" className="m-auto w-96 rounded-lg border border-edge bg-raised p-3 text-ink shadow-xl"><Stickers /></div>
          <Icon icon={FolderInput} label="Add this composition to the project assets, to use it in a video" disabled={!photo.layers.length} onClick={sendToBin} />
          <Icon icon={Minus} label="Zoom out" onClick={() => setZoom((z) => z / 1.25)} />
          <span className="w-11 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <Icon icon={Plus} label="Zoom in" onClick={() => setZoom((z) => z * 1.25)} />
          <Icon icon={Maximize} label="Fit to window" onClick={fit} />
        </span>
      </div>
      <div className="flex min-h-0 flex-1 max-md:flex-col-reverse">
        {!phone && <div role="toolbar" aria-label="Tools" aria-orientation={phone ? 'horizontal' : 'vertical'} className="flex shrink-0 items-center gap-1 border-line bg-panel max-md:h-12 max-md:overflow-x-auto max-md:border-t max-md:px-2 md:w-10 md:flex-col md:overflow-y-auto md:border-r md:py-2 md:pointer-coarse:w-13">
          {TOOLS.map(([t, label, I]) => <Icon key={t} icon={I} size={16} label={label} pressed={tool === t} onClick={() => set({ tool: t })} />)}
        </div>}
        <div
          ref={view} className="flex min-w-0 flex-1 overflow-auto bg-base"
          onDragOver={(e) => e.dataTransfer.types.includes(ASSET_MIME) && e.preventDefault()}
          onDrop={(e) => {
            const a = get().assets.find((x) => x.id === e.dataTransfer.getData(ASSET_MIME))
            if (a) addImage(a, photo.layers.length ? at(e) : undefined)
          }}
        >
          <div
            className="flex min-h-full min-w-full shrink-0 touch-none items-center justify-center p-3 md:p-7"
            style={{ cursor: painting ? 'none' : tool === 'move' ? 'default' : 'crosshair' }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          >
            <div className="checker relative shrink-0 shadow-2xl" style={{ width: photo.w * zoom, height: photo.h * zoom }}>
              <canvas ref={canvas} width={photo.w} height={photo.h} className="block size-full" style={{ imageRendering: zoom > 3 ? 'pixelated' : undefined }} aria-label="Canvas" />
              {!photo.layers.length && <p className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-sm text-dim">{tr('Open an image from the project assets, or pick a tool and start drawing.')}</p>}
              <svg viewBox={`0 0 ${photo.w} ${photo.h}`} className="absolute inset-0 size-full overflow-visible" fill="none">
                {tool === 'move' && sel && !sel.locked && sel.visible && sel.type !== 'adjustment' && <TransformBox l={sel} zoom={zoom} />}
                {photo.selection && ['#000', '#fff'].map((c, i) => (
                  <polygon key={c} points={photo.selection!.map((p) => `${p.x},${p.y}`).join(' ')} stroke={c} className={i ? 'ants' : ''} vectorEffect="non-scaling-stroke" />
                ))}
                {cropBox && (
                  <>
                    <path fillRule="evenodd" fill="#000" fillOpacity={0.6} d={`M0 0H${photo.w}V${photo.h}H0ZM${cropBox.x} ${cropBox.y}v${cropBox.h}h${cropBox.w}v${-cropBox.h}Z`} />
                    <rect x={cropBox.x} y={cropBox.y} width={cropBox.w} height={cropBox.h} stroke="#fff" vectorEffect="non-scaling-stroke" />
                    {[1, 2].map((i) => (
                      <path key={i} stroke="#fff" strokeOpacity={0.4} vectorEffect="non-scaling-stroke" d={`M${cropBox.x + (cropBox.w * i) / 3} ${cropBox.y}v${cropBox.h}M${cropBox.x} ${cropBox.y + (cropBox.h * i) / 3}h${cropBox.w}`} />
                    ))}
                    {corners(cropBox).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={(isTouch ? 9 : 6) / zoom} fill="#fff" stroke="none" />)}
                  </>
                )}
                {painting && <circle ref={cursor} r={brush.size / 2} cx={-9999} stroke="#fff" style={{ mixBlendMode: 'difference' }} vectorEffect="non-scaling-stroke" pointerEvents="none" />}
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function TransformBox({ l, zoom }: { l: Layer; zoom: number }) {
  const { w, h } = layerSize(l)
  const m = layerMatrix(l)
  const pt = (hx: number, hy: number) => m.transformPoint({ x: (hx * w) / 2, y: (hy * h) / 2 })
  const s = (isTouch ? 12 : 9) / zoom
  const grab = 30 / zoom // invisible finger-sized target around each handle
  const reach = (isTouch ? 38 : 24) / zoom
  const top = pt(0, -1)
  const a = ((l.rotation - 90) * Math.PI) / 180
  const flip = Math.sign(l.scaleY)
  const knob = { x: top.x + Math.cos(a) * reach * flip, y: top.y + Math.sin(a) * reach * flip }
  return (
    <g stroke="var(--accent)">
      <polygon points={[pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)].map((p) => `${p.x},${p.y}`).join(' ')} vectorEffect="non-scaling-stroke" />
      <line x1={top.x} y1={top.y} x2={knob.x} y2={knob.y} vectorEffect="non-scaling-stroke" />
      <circle data-handle="rotate" cx={knob.x} cy={knob.y} r={s * 0.6} fill="#fff" vectorEffect="non-scaling-stroke" className="cursor-grab" />
      {isTouch && <circle data-handle="rotate" cx={knob.x} cy={knob.y} r={grab / 2} fill="transparent" stroke="none" />}
      {HANDLES.map(([hx, hy]) => {
        const p = pt(hx, hy)
        if (isTouch) {
          // Edge handles would crowd the corners on a small layer
          if ((!hx && Math.abs(w * l.scaleX) * zoom < 100) || (!hy && Math.abs(h * l.scaleY) * zoom < 100)) return null
          // Pushed outwards so the layer itself stays free to drag
          const d = Math.hypot(p.x - l.x, p.y - l.y) || 1
          const out = 10 / zoom
          return (
            <g key={`${hx},${hy}`}>
              <circle cx={p.x} cy={p.y} r={s / 2} fill="#fff" vectorEffect="non-scaling-stroke" />
              <circle data-handle={`${hx},${hy}`} cx={p.x + ((p.x - l.x) / d) * out} cy={p.y + ((p.y - l.y) / d) * out} r={grab / 2} fill="transparent" stroke="none" />
            </g>
          )
        }
        return <rect key={`${hx},${hy}`} data-handle={`${hx},${hy}`} x={p.x - s / 2} y={p.y - s / 2} width={s} height={s} fill="#fff" vectorEffect="non-scaling-stroke" className="cursor-pointer" />
      })}
    </g>
  )
}
