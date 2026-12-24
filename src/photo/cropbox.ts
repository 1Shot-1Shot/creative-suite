// Crop frame maths, in document pixels. No DOM, so it runs under `npm test`.
import type { Point } from '../lib/types.ts'

export type Box = { x: number; y: number; w: number; h: number }
const MIN = 16
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi))

/** The largest centred frame of this shape. */
export function fitRatio(W: number, H: number, ratio: number): Box {
  const w = Math.min(W, H * ratio)
  const h = w / ratio
  return { x: (W - w) / 2, y: (H - h) / 2, w, h }
}

export const moveBox = (b: Box, dx: number, dy: number, W: number, H: number): Box =>
  ({ ...b, x: clamp(b.x + dx, 0, W - b.w), y: clamp(b.y + dy, 0, H - b.h) })

/** Drags an edge or corner (hx, hy in -1..1) to p. The opposite side stays put; a locked ratio is kept. */
export function resizeBox(b: Box, hx: number, hy: number, p: Point, ratio: number | null, W: number, H: number): Box {
  if (ratio) {
    // An edge acts as the corner next to it, since both sides must change
    const [sx, sy] = [hx || 1, hy || 1]
    const ax = sx > 0 ? b.x : b.x + b.w
    const ay = sy > 0 ? b.y : b.y + b.h
    const wanted = Math.max(hx ? (p.x - ax) * sx : 0, hy ? (p.y - ay) * sy * ratio : 0)
    const w = Math.min(Math.max(wanted, MIN, MIN * ratio), sx > 0 ? W - ax : ax, (sy > 0 ? H - ay : ay) * ratio)
    const h = w / ratio
    return { x: sx > 0 ? ax : ax - w, y: sy > 0 ? ay : ay - h, w, h }
  }
  let [x0, y0, x1, y1] = [b.x, b.y, b.x + b.w, b.y + b.h]
  if (hx < 0) x0 = clamp(p.x, 0, x1 - MIN)
  if (hx > 0) x1 = clamp(p.x, x0 + MIN, W)
  if (hy < 0) y0 = clamp(p.y, 0, y1 - MIN)
  if (hy > 0) y1 = clamp(p.y, y0 + MIN, H)
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}
