// Draws one timeline frame. The preview and the exporter both call this, so what you see is what you get.
import { applyFx } from '../lib/fx.ts'
import { NEUTRAL_FX } from '../lib/store.ts'
import type { Clip, Sequence } from '../lib/types.ts'
import { activeClip, animValue, entrance, previousClip, sourceTime, transitionProgress } from './timeline.ts'

export type Frame = { src: TexImageSource & CanvasImageSource; w: number; h: number; natural?: boolean }
export type Shot = { clip: Clip; prev?: Clip; p: number | null }

/** What is on screen at t, bottom track first. */
export function shotsAt(seq: Sequence, t: number): Shot[] {
  const shots: Shot[] = []
  for (const tr of [...seq.tracks].reverse()) {
    if (tr.kind !== 'video' || !tr.visible) continue
    const clip = activeClip(seq.clips, tr.id, t)
    if (!clip) continue
    const p = transitionProgress(clip, t)
    shots.push({ clip, p, prev: p === null ? undefined : previousClip(seq.clips, clip) })
  }
  return shots
}

/** Source position for a clip; an outgoing clip with no spare footage holds its last frame. */
export const clampedSource = (c: Clip, t: number) => Math.max(0, Math.min(sourceTime(c, t), c.srcDur - 0.03))

let scratch: HTMLCanvasElement | null = null
let small: HTMLCanvasElement | null = null

/** Fills the frame with a soft copy of the picture. Blurred at thumbnail size, which looks the same and costs little. */
function drawBackdrop(ctx: CanvasRenderingContext2D, f: Frame) {
  const { width: W, height: H } = ctx.canvas
  small ??= document.createElement('canvas')
  const k = 96 / Math.max(W, H)
  const [w, h] = [Math.round(W * k), Math.round(H * k)]
  if (small.width !== w || small.height !== h) [small.width, small.height] = [w, h]
  const cover = Math.max(w / f.w, h / f.h)
  const g = small.getContext('2d')!
  g.fillRect(0, 0, w, h)
  g.drawImage(f.src, (w - f.w * cover) / 2, (h - f.h * cover) / 2, f.w * cover, f.h * cover)
  ctx.drawImage(applyFx(small, w, h, { ...NEUTRAL_FX, blur: 4, exposure: -0.6 }), 0, 0, W, H)
}

export function drawSequence(ctx: CanvasRenderingContext2D, seq: Sequence, t: number, frameOf: (c: Clip) => Frame | null) {
  const { width: W, height: H } = ctx.canvas
  const k = W / seq.w
  const reset = (c: CanvasRenderingContext2D) => {
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
  const draw = (g: CanvasRenderingContext2D, c: Clip, alpha: number, dx = 0) => {
    const f = frameOf(c)
    const e = entrance(c, t)
    const a = alpha * e.alpha * animValue(c, 'opacity', t)
    if (!f || a <= 0) return
    const fit = (f.natural ? 1 : Math.min(seq.w / f.w, seq.h / f.h)) * animValue(c, 'scale', t) * e.scale
    g.setTransform(k, 0, 0, k, (seq.w / 2 + animValue(c, 'x', t) + dx) * k, (seq.h / 2 + animValue(c, 'y', t) + e.dy * seq.h) * k)
    g.rotate((animValue(c, 'rotation', t) * Math.PI) / 180)
    g.scale(c.flip ? -fit : fit, fit)
    g.globalAlpha = Math.min(1, a)
    g.drawImage(applyFx(f.src, f.w, f.h, c.fx), -f.w / 2, -f.h / 2, f.w, f.h)
  }

  reset(ctx)
  const shots = shotsAt(seq, t)
  ctx.fillStyle = seq.bg && seq.bg !== 'blur' ? seq.bg : '#000'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#000'
  const main = seq.bg === 'blur' && shots.find((s) => s.clip.track === 'V1' && !s.clip.text)
  if (main) {
    for (const [c, alpha] of [[main.prev, 1], [main.clip, main.prev ? main.p! : 1]] as const) {
      const f = c && frameOf(c)
      if (!f) continue
      ctx.globalAlpha = alpha
      drawBackdrop(ctx, f)
    }
    reset(ctx)
  }
  for (const { clip, prev, p } of shots) {
    const type = p === null ? 'none' : clip.transition.type
    if (p === null || type === 'none') draw(ctx, clip, 1)
    else if (type === 'dissolve') {
      // Weighted sum in isolation: a plain fade-over would let lower tracks show through mid-way
      scratch ??= document.createElement('canvas')
      if (scratch.width !== W || scratch.height !== H) [scratch.width, scratch.height] = [W, H]
      const g = scratch.getContext('2d')!
      reset(g)
      g.clearRect(0, 0, W, H)
      if (prev) draw(g, prev, 1 - p)
      g.globalCompositeOperation = 'lighter'
      draw(g, clip, p)
      reset(ctx)
      ctx.drawImage(scratch, 0, 0)
    } else if (type === 'dip') {
      const out = prev && p < 0.5
      draw(ctx, out ? prev : clip, 1)
      reset(ctx)
      ctx.globalAlpha = !prev ? 1 - p : out ? p * 2 : 2 - p * 2
      ctx.fillRect(0, 0, W, H)
    } else {
      if (prev) draw(ctx, prev, 1)
      draw(ctx, clip, 1, (type === 'slideLeft' ? 1 : -1) * (1 - p) * seq.w)
    }
    reset(ctx)
  }
}
