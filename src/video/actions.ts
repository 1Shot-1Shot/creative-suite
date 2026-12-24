import { currentClip, doc, editClips, editSeq, get, NEUTRAL_FX, patchClip, set, toast } from '../lib/store.ts'
import type { AnimProp, Asset, Clip, Sequence } from '../lib/types.ts'
import { newText } from '../photo/actions.ts'
import { seek } from './player.ts'
import { activeClip, clipEnd, fitScale, follow, mainOrder, packMain, placeClip, razor, rippleDelete, setKey } from './timeline.ts'

export const trackKind = (kind: Asset['kind']) => (kind === 'audio' ? 'audio' : 'video')

function makeClip(a: Asset, track: string, start: number): Clip {
  return {
    id: crypto.randomUUID(), track, assetId: a.id, kind: a.kind, name: a.name, start, in: 0,
    dur: a.kind === 'image' ? 5 : a.duration, srcDur: a.kind === 'image' ? Infinity : a.duration, speed: 1,
    volume: 1, fadeIn: 0, fadeOut: 0, base: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 }, keys: {},
    fx: NEUTRAL_FX, transition: { type: 'none', dur: 1 },
  }
}

/** The first picture decides the frame, so a portrait phone video is not shown between black bars. */
function frameFor(s: Sequence, a: Asset): Pick<Sequence, 'w' | 'h'> {
  if (a.kind === 'audio' || s.clips.some((c) => c.kind !== 'audio')) return { w: s.w, h: s.h }
  const r = a.w / a.h
  return r > 1.2 ? { w: 1920, h: 1080 } : r < 0.83 ? { w: 1080, h: 1920 } : { w: 1080, h: 1080 }
}

/** Without a position the asset is appended to V1 or A1. */
export function addClip(a: Asset, track = a.kind === 'audio' ? 'A1' : 'V1', start?: number) {
  const { tracks, clips } = doc().seq
  if (tracks.find((t) => t.id === track)!.kind !== trackKind(a.kind))
    return toast(`${a.kind === 'audio' ? 'Audio goes on A1 or A2' : 'Images and video go on V1, V2 or V3'}`)
  const at = start ?? clips.filter((c) => c.track === track).reduce((m, c) => Math.max(m, clipEnd(c)), 0)
  const clip = makeClip(a, track, at)
  editSeq('Add clip', (s) => ({ ...s, ...frameFor(s, a), clips: placeClip(s.clips, clip) }))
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
  const before = doc().seq.clips.length
  editClips(ripple ? 'Ripple delete' : 'Delete clip', (cs) => (ripple ? follow(cs, rippleDelete(cs, c.id)) : cs.filter((x) => x.id !== c.id)))
  if (before - doc().seq.clips.length > 1) toast('The text or overlay on this clip was deleted with it. Undo brings both back.')
  set({ clipId: null })
}

export const snapPoints = (exclude?: string) => [
  0, get().time, ...doc().seq.clips.filter((c) => c.id !== exclude).flatMap((c) => [c.start, clipEnd(c)]),
]

const isFree = (track: string, from: number, to: number) =>
  !doc().seq.clips.some((c) => c.track === track && c.start < to - 0.01 && clipEnd(c) > from + 0.01)

/** Adds to the main track beside the clip under the playhead; everything after it moves along. */
export function insertMain(assets: Asset[]) {
  const visual = assets.filter((a) => a.kind !== 'audio')
  if (!visual.length) return
  const t = get().time
  const added = visual.map((a) => makeClip(a, 'V1', 0))
  editSeq('Add clip', (s) => {
    const order = mainOrder(s.clips)
    const at = order.filter((id) => { const c = s.clips.find((x) => x.id === id)!; return c.start + c.dur / 2 < t }).length
    return { ...s, ...frameFor(s, visual[0]), clips: follow(s.clips, packMain([...s.clips, ...added], order.toSpliced(at, 0, ...added.map((c) => c.id)))) }
  })
  set({ clipId: null })
  seek(doc().seq.clips.find((c) => c.id === added[0].id)!.start)
}

/** Places on the first of `tracks` that is empty at the playhead. */
function addFree(clip: Clip, tracks: string[], label: string, start = get().time) {
  const track = tracks.find((t) => isFree(t, start, start + clip.dur))
  if (!track) return toast('No free track here. Move the playhead and try again.')
  editClips(label, (cs) => [...cs, { ...clip, track, start }])
  set({ clipId: clip.id })
}
export const addOverlay = (assets: Asset[]) => assets.filter((a) => a.kind !== 'audio').forEach((a) => {
  const c = makeClip(a, 'V2', 0)
  addFree({ ...c, base: { ...c.base, scale: 0.5 } }, ['V2', 'V3'], 'Overlay')
})
export const addAudio = (assets: Asset[], label = 'Add music', start?: number) =>
  assets.forEach((a) => a.kind === 'audio' && addFree(makeClip(a, 'A1', 0), ['A1', 'A2'], label, start))

/** A text to type into, or a sticker when `sticker` is given. */
export function addTitle(sticker?: string) {
  const { w, h } = doc().seq
  const text = { ...newText({ x: 0, y: 0 }, Math.min(w, h) / (sticker ? 4 : 9)), ...(sticker && { text: sticker }) }
  const blank: Asset = { id: '', kind: 'image', name: 'Text', url: '', thumb: '', w: 1, h: 1, duration: 0, hasAudio: false }
  addFree({ ...makeClip(blank, 'V2', 0), dur: 3, text }, ['V3', 'V2'], sticker ? 'Add sticker' : 'Add text') // V3 is on top, so overlays do not hide it
}

export function duplicateClip() {
  const c = currentClip()
  if (!c) return
  const copy: Clip = { ...c, id: crypto.randomUUID(), start: clipEnd(c) }
  if (c.track === 'V1') {
    const order = mainOrder(doc().seq.clips)
    editClips('Duplicate', (cs) => follow(cs, packMain([...cs, copy], order.toSpliced(order.indexOf(c.id) + 1, 0, copy.id))))
  } else if (isFree(c.track, copy.start, clipEnd(copy))) editClips('Duplicate', (cs) => [...cs, copy])
  else return toast('No free track here. Move the playhead and try again.')
  set({ clipId: copy.id })
}

/** Moves a clip between the main track and a layer above it. */
export function toggleOverlay() {
  const c = currentClip()
  if (!c) return
  if (c.track !== 'V1') {
    const order = mainOrder(doc().seq.clips)
    const at = order.filter((id) => doc().seq.clips.find((x) => x.id === id)!.start < c.start).length
    return editClips('To main', (cs) => follow(cs, packMain(cs.map((x) => (x.id === c.id ? { ...x, track: 'V1', base: { ...x.base, x: 0, y: 0, scale: 1 } } : x)), order.toSpliced(at, 0, c.id))))
  }
  const track = ['V2', 'V3'].find((t) => isFree(t, c.start, clipEnd(c)))
  if (!track) return toast('No free track here. Move the playhead and try again.')
  editClips('Overlay', (cs) => follow(cs, packMain(cs.map((x) => (x.id === c.id ? { ...x, track, base: { ...x.base, scale: x.base.scale / 2 } } : x)))))
}

/** Cuts the selected clip at the playhead, or the picture there when none is selected. */
export function split() {
  const c = currentClip() ?? clipAtPlayhead()
  const before = doc().seq.clips
  if (c) cutAt(get().time, c.id)
  if (doc().seq.clips === before) toast('Move the playhead inside the clip to split it')
}

/** Shows the picture whole, or lets it cover the frame. */
export function fitClip(c: Clip, fill: boolean, rotation = c.base.rotation) {
  const { w, h } = doc().seq
  const a = get().assets.find((x) => x.id === c.assetId)
  if (!a) return
  setAnim(c, { x: 0, y: 0, rotation, scale: fitScale(a.w, a.h, w, h, rotation, fill) }, fill ? 'Fill frame' : 'Fit frame', 'fit')
}
export function turnClip(c: Clip) {
  const rotation = ((c.base.rotation + 90 + 180) % 360) - 180
  // A main clip is fitted again, or a turned picture would stick out of the frame; overlays keep their size
  if (c.track === 'V1' && !c.text) fitClip(c, false, rotation)
  else setAnim(c, { rotation }, 'Rotate', 'turn')
}

/** Copies the selected clip's effects or transition to every clip on the main track. */
export function applyToAll(what: 'fx' | 'transition') {
  const c = currentClip()
  if (!c) return
  editClips('Apply to all', (cs) => cs.map((x) => (x.track === 'V1' && !x.text ? { ...x, [what]: c[what] } : x)))
  toast('Applied to all the clips')
}

/** Topmost picture at the playhead. */
export function clipAtPlayhead(skipText = false): Clip | undefined {
  const { tracks, clips } = doc().seq
  for (const tr of tracks) {
    const c = tr.kind === 'video' && tr.visible ? activeClip(clips, tr.id, get().time) : undefined
    if (c && !(skipText && c.text)) return c
  }
}

/** Sets animated properties: on a keyframe at the playhead if the property has any, otherwise for the whole clip. */
export function setAnim(c: Clip, values: Partial<Record<AnimProp, number>>, label: string, key: string) {
  const t = Math.min(c.dur, Math.max(0, get().time - c.start))
  const base = { ...c.base }
  const keys = { ...c.keys }
  for (const [p, v] of Object.entries(values) as [AnimProp, number][]) {
    if (keys[p]?.length) keys[p] = setKey(keys[p], t, v)
    else base[p] = v
  }
  patchClip(c.id, { base, keys }, label, `anim:${key}:${t}`)
}
