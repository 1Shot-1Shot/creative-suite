// Pure timeline maths: no DOM, so it runs under `npm test`.
import type { AnimProp, Clip, Keyframe, Sequence, Track } from '../lib/types.ts'

export const MIN_DUR = 0.04
const EPS = 1e-3
const newId = () => crypto.randomUUID()

export const clipEnd = (c: Clip) => c.start + c.dur
export const seqDuration = (s: Sequence) => s.clips.reduce((m, c) => Math.max(m, clipEnd(c)), 0)

/** Source time shown at timeline time t. May fall outside the clip's trimmed range. */
export const sourceTime = (c: Clip, t: number) => c.in + (t - c.start) * c.speed

const shiftKeys = (c: Clip, map: (t: number) => number): Clip['keys'] =>
  Object.fromEntries(Object.entries(c.keys).map(([p, ks]) => [p, ks.map((k) => ({ ...k, t: map(k.t) }))]))

/** Moves the clip's left edge to `start` and leaves its content where it is on the timeline. */
export function trimStart(c: Clip, start: number): Clip {
  const earliest = c.srcDur === Infinity ? 0 : Math.max(0, c.start - c.in / c.speed)
  const s = Math.min(Math.max(start, earliest), clipEnd(c) - MIN_DUR)
  const d = s - c.start
  return {
    ...c,
    start: s,
    dur: c.dur - d,
    in: c.srcDur === Infinity ? 0 : Math.max(0, c.in + d * c.speed),
    keys: shiftKeys(c, (t) => t - d), // out-of-range keys are kept so interpolation stays the same
  }
}

export function trimEnd(c: Clip, end: number): Clip {
  const latest = c.start + (c.srcDur - c.in) / c.speed
  return { ...c, dur: Math.max(MIN_DUR, Math.min(end, latest) - c.start) }
}

/** Trims, but stops at neighbouring clips on the same track. */
export function trimWithin(clips: Clip[], c: Clip, edge: 'start' | 'end', t: number): Clip {
  const others = clips.filter((o) => o.track === c.track && o.id !== c.id)
  if (edge === 'start') {
    const wall = Math.max(0, ...others.filter((o) => clipEnd(o) <= c.start + EPS).map(clipEnd))
    return trimStart(c, Math.max(t, wall))
  }
  const wall = Math.min(Infinity, ...others.filter((o) => o.start >= clipEnd(c) - EPS).map((o) => o.start))
  return trimEnd(c, Math.min(t, wall))
}

export function splitClip(c: Clip, t: number): [Clip, Clip] | null {
  if (t < c.start + MIN_DUR || t > clipEnd(c) - MIN_DUR) return null
  return [
    { ...trimEnd(c, t), fadeOut: 0, animOut: undefined },
    { ...trimStart(c, t), id: newId(), fadeIn: 0, animIn: undefined, transition: { type: 'none', dur: c.transition.dur } },
  ]
}

export function razor(clips: Clip[], t: number, id?: string): Clip[] {
  return clips.flatMap((c) => (id && c.id !== id ? [c] : (splitClip(c, t) ?? [c])))
}

/** Puts `clip` on its track and overwrites whatever it lands on. */
export function placeClip(clips: Clip[], clip: Clip): Clip[] {
  const a = clip.start
  const b = clipEnd(clip)
  const rest = clips
    .filter((c) => c.id !== clip.id)
    .flatMap((c) => {
      if (c.track !== clip.track || clipEnd(c) <= a + EPS || c.start >= b - EPS) return [c]
      const out: Clip[] = []
      if (c.start < a - MIN_DUR) out.push({ ...trimEnd(c, a), fadeOut: 0 })
      if (clipEnd(c) > b + MIN_DUR) out.push({ ...trimStart(c, b), id: out.length ? newId() : c.id, fadeIn: 0 })
      return out
    })
  return [...rest, clip]
}

/** Removes a clip and closes the gap it leaves on its track. */
export function rippleDelete(clips: Clip[], id: string): Clip[] {
  const gone = clips.find((c) => c.id === id)
  if (!gone) return clips
  return clips
    .filter((c) => c.id !== id)
    .map((c) => (c.track === gone.track && c.start >= clipEnd(gone) - EPS ? { ...c, start: c.start - gone.dur } : c))
}

export const mainOrder = (clips: Clip[]) => clips.filter((c) => c.track === 'V1').sort((a, b) => a.start - b.start).map((c) => c.id)

/** Lays the main track's clips end to end in the given order, as phone editors do. Other tracks stay put. */
export function packMain(clips: Clip[], order = mainOrder(clips)): Clip[] {
  const starts = new Map<string, number>()
  let t = 0
  for (const id of order) {
    starts.set(id, t)
    t += clips.find((c) => c.id === id)!.dur
  }
  return clips.map((c) => (starts.has(c.id) ? { ...c, start: starts.get(c.id)! } : c))
}

/**
 * Keeps titles and overlays on the main clip they sat on after `before` became `after`. One that lay entirely
 * on a deleted clip goes with it. Sound stays put, since music usually runs under everything.
 */
export function follow(before: Clip[], after: Clip[]): Clip[] {
  const main = before.filter((c) => c.track === 'V1')
  const was = new Map(before.map((c) => [c.id, c]))
  const now = new Map(after.map((c) => [c.id, c]))
  const out = after.flatMap((c) => {
    if (c.track === 'V1' || c.kind === 'audio' || was.get(c.id)?.track !== c.track) return [c]
    const host = main.find((m) => c.start >= m.start - EPS && c.start < clipEnd(m) - EPS)
    if (!host) return [c]
    const next = now.get(host.id)
    if (!next) return clipEnd(c) <= clipEnd(host) + EPS ? [] : [c]
    if (next.track !== 'V1') return [c]
    const at = next.start + (sourceTime(host, c.start) - next.in) / next.speed
    return [{ ...c, start: Math.min(Math.max(at, next.start), clipEnd(next) - MIN_DUR) }]
  })
  // Two that now collide are laid one after the other instead of cutting into each other
  const starts = new Map<string, number>()
  for (const track of new Set(out.filter((c) => c.track !== 'V1' && c.kind !== 'audio').map((c) => c.track))) {
    let free = 0
    for (const c of out.filter((x) => x.track === track).sort((a, b) => a.start - b.start)) {
      const start = c.start < free - EPS ? free : c.start
      starts.set(c.id, start)
      free = start + c.dur
    }
  }
  return out.map((c) => (starts.has(c.id) && starts.get(c.id) !== c.start ? { ...c, start: starts.get(c.id)! } : c))
}

/** Changes speed; later clips on the track move with the new end so nothing overlaps. */
export function setSpeed(clips: Clip[], id: string, speed: number): Clip[] {
  const c = clips.find((x) => x.id === id)
  if (!c || c.kind === 'image') return clips
  const ratio = c.speed / speed
  const next: Clip = { ...c, speed, dur: Math.max(MIN_DUR, c.dur * ratio), keys: shiftKeys(c, (t) => t * ratio) }
  const delta = next.dur - c.dur
  return clips.map((x) =>
    x.id === id ? next : x.track === c.track && x.start >= clipEnd(c) - EPS ? { ...x, start: x.start + delta } : x,
  )
}

export function interpolate(keys: Keyframe[] | undefined, base: number, t: number): number {
  if (!keys?.length) return base
  if (t <= keys[0].t) return keys[0].v
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]
    const b = keys[i]
    if (t <= b.t) return a.v + ((b.v - a.v) * (t - a.t)) / (b.t - a.t)
  }
  return keys[keys.length - 1].v
}

export const animValue = (c: Clip, p: AnimProp, t: number) => interpolate(c.keys[p], c.base[p], t - c.start)

const ANIM_LEN = 0.4
/** Entrance and exit animation at t. `dy` is a fraction of the frame height. */
export function entrance(c: Clip, t: number): { alpha: number; scale: number; dy: number } {
  const len = Math.min(ANIM_LEN, c.dur / 2)
  const out = { alpha: 1, scale: 1, dy: 0 }
  for (const [type, left] of [[c.animIn, t - c.start], [c.animOut, clipEnd(c) - t]] as const) {
    const p = Math.min(1, Math.max(0, left / len))
    if (!type || p === 1) continue
    const ease = 1 - (1 - p) ** 3
    out.alpha *= type === 'pop' ? Math.min(1, p * 3) : p
    if (type === 'pop') out.scale *= 0.4 + 0.6 * ease
    if (type === 'rise') out.dy += (1 - ease) * 0.12
  }
  return out
}

/** Clip scale that shows a w x h picture whole in the frame, or covers the frame, allowing for quarter turns. */
export function fitScale(w: number, h: number, W: number, H: number, rotation: number, fill: boolean): number {
  const [a, b] = Math.abs(Math.round(rotation / 90)) % 2 ? [h, w] : [w, h]
  return (fill ? Math.max : Math.min)(W / a, H / b) / Math.min(W / w, H / h)
}

export const KEY_EPS = 1 / 60
export const keyAt = (keys: Keyframe[] | undefined, t: number) => keys?.find((k) => Math.abs(k.t - t) < KEY_EPS)

/** Adds a keyframe at t, or replaces the one already there. */
export function setKey(keys: Keyframe[] | undefined, t: number, v: number): Keyframe[] {
  return [...(keys ?? []).filter((k) => Math.abs(k.t - t) >= KEY_EPS), { t, v }].sort((a, b) => a.t - b.t)
}

export function snap(t: number, points: number[], tolerance: number): number {
  let best = t
  let dist = tolerance
  for (const p of points) {
    const d = Math.abs(p - t)
    if (d < dist) [best, dist] = [p, d]
  }
  return best
}

export const activeClip = (clips: Clip[], track: string, t: number) =>
  clips.find((c) => c.track === track && t >= c.start - 1e-6 && t < clipEnd(c) - 1e-6)

export const previousClip = (clips: Clip[], c: Clip) =>
  clips.find((o) => o.id !== c.id && o.track === c.track && Math.abs(clipEnd(o) - c.start) < 0.02)

/** Progress 0..1 while the clip's incoming transition runs, null otherwise. */
export function transitionProgress(c: Clip, t: number): number | null {
  const d = Math.min(c.transition.dur, c.dur)
  if (c.transition.type === 'none' || d <= 0) return null
  const p = (t - c.start) / d
  return p < 1 ? Math.max(0, p) : null
}

/** Mute always wins; once any track is soloed only soloed tracks are heard. */
export function trackGain(tracks: Track[], id: string): number {
  const tr = tracks.find((x) => x.id === id)
  if (!tr || tr.muted || (tracks.some((x) => x.solo) && !tr.solo)) return 0
  return tr.volume
}

/** Clip gain at time t: volume with linear fades, which are cut short if they would overlap. */
export function clipGain(c: Clip, t: number): number {
  const u = t - c.start
  const fi = Math.min(c.fadeIn, c.dur)
  const fo = Math.min(c.fadeOut, c.dur - fi)
  const up = fi > 0 ? Math.min(1, u / fi) : 1
  const down = fo > 0 ? Math.min(1, (c.dur - u) / fo) : 1
  return c.volume * Math.max(0, Math.min(up, down))
}

export function timecode(t: number, fps = 30): string {
  const f = Math.round(t * fps)
  const p = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return `${p(f / fps / 3600)}:${p((f / fps / 60) % 60)}:${p((f / fps) % 60)}:${p(f % fps)}`
}
