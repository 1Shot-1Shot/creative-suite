// Draws one timeline frame. The preview and the exporter both call this, so what you see is what you get.
import { applyFx } from '../lib/fx.ts'
import type { Clip, Sequence } from '../lib/types.ts'
import { activeClip, animValue, previousClip, sourceTime, transitionProgress } from './timeline.ts'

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
    const a = alpha * animValue(c, 'opacity', t)
    if (!f || a <= 0) return
    const fit = (f.natural ? 1 : Math.min(seq.w / f.w, seq.h / f.h)) * animValue(c, 'scale', t)
    g.setTransform(k, 0, 0, k, (seq.w / 2 + animValue(c, 'x', t) + dx) * k, (seq.h / 2 + animValue(c, 'y', t)) * k)
    g.rotate((animValue(c, 'rotation', t) * Math.PI) / 180)
    g.scale(fit, fit)
    g.globalAlpha = Math.min(1, a)
    g.drawImage(applyFx(f.src, f.w, f.h, c.fx), -f.w / 2, -f.h / 2, f.w, f.h)
  }

  reset(ctx)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  for (const { clip, prev, p } of shotsAt(seq, t)) {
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
