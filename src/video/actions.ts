import { currentClip, doc, editClips, get, NEUTRAL_FX, set, toast } from '../lib/store.ts'
import type { Asset, Clip } from '../lib/types.ts'
import { clipEnd, placeClip, razor, rippleDelete } from './timeline.ts'

export const trackKind = (kind: Asset['kind']) => (kind === 'audio' ? 'audio' : 'video')

function makeClip(a: Asset, track: string, start: number): Clip {
  return {
    id: crypto.randomUUID(), track, assetId: a.id, kind: a.kind, name: a.name, start, in: 0,
    dur: a.kind === 'image' ? 5 : a.duration, srcDur: a.kind === 'image' ? Infinity : a.duration, speed: 1,
    volume: 1, fadeIn: 0, fadeOut: 0, base: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 }, keys: {},
    fx: NEUTRAL_FX, transition: { type: 'none', dur: 1 },
  }
}

/** Without a position the asset is appended to V1 or A1. */
export function addClip(a: Asset, track = a.kind === 'audio' ? 'A1' : 'V1', start?: number) {
  const { tracks, clips } = doc().seq
  if (tracks.find((t) => t.id === track)!.kind !== trackKind(a.kind))
    return toast(`${a.kind === 'audio' ? 'Audio goes on A1 or A2' : 'Images and video go on V1, V2 or V3'}`)
  const at = start ?? clips.filter((c) => c.track === track).reduce((m, c) => Math.max(m, clipEnd(c)), 0)
  const clip = makeClip(a, track, at)
  editClips('Add clip', (cs) => placeClip(cs, clip))
  set({ clipId: clip.id })
}

export const cutAt = (t: number, id?: string) =>
  editClips('Razor', (cs) => {
    const next = razor(cs, t, id)
    return next.length === cs.length ? cs : next
  })

export function deleteClip(ripple: boolean) {
  const c = currentClip()
  if (!c) return
  editClips(ripple ? 'Ripple delete' : 'Delete clip', (cs) => (ripple ? rippleDelete(cs, c.id) : cs.filter((x) => x.id !== c.id)))
  set({ clipId: null })
}

export const snapPoints = (exclude?: string) => [
  0, get().time, ...doc().seq.clips.filter((c) => c.id !== exclude).flatMap((c) => [c.start, clipEnd(c)]),
]
