// Pixel storage. A raster never changes once a stroke ends: edits copy it under a new id, so Undo just points back.
import { isTouch } from '../ui/device.ts'
import { get, set, useStore } from '../lib/store.ts'

const rasters = new Map<string, HTMLCanvasElement>()
// Phones close a tab that uses too much memory
const BUDGET = (isTouch ? 256 : 700) * 1024 * 1024

export const getRaster = (id: string) => rasters.get(id)

export function createRaster(w: number, h: number, from?: CanvasImageSource, id: string = crypto.randomUUID()) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  if (from) ctx.drawImage(from, 0, 0, w, h)
  rasters.set(id, c)
  return { id, ctx }
}

function collect() {
  const used = new Set(get().history.flatMap((h) => h.doc.photo.layers.map((l) => (l.type === 'image' ? l.raster : ''))))
  let bytes = 0
  for (const [id, c] of rasters) {
    if (used.has(id)) bytes += c.width * c.height * 4
    else {
      c.width = c.height = 0 // releases the pixels without waiting for the garbage collector
      rasters.delete(id)
    }
  }
  // Over budget: give up the oldest undo step. That triggers another pass until it fits.
  if (bytes > BUDGET && get().idx > 0) set((s) => ({ history: s.history.slice(1), idx: s.idx - 1 }))
}
useStore.subscribe((s, prev) => {
  if (s.history !== prev.history) collect()
})
