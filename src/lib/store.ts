import { create } from 'zustand'
import { tr } from '../ui/i18n.ts'
import type { Asset, Clip, Doc, Fx, Layer, Mode, PhotoDoc, Sequence, Track } from './types.ts'

export const NEUTRAL_FX: Fx = { exposure: 0, brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0, sharpen: 0, vignette: 0 }
export const isNeutral = (fx: Fx) => Object.values(fx).every((v) => v === 0)

const track = (id: string, kind: Track['kind']): Track => ({ id, kind, visible: true, muted: false, solo: false, volume: 1 })
const EMPTY: Doc = {
  photo: { w: 1920, h: 1080, layers: [], selection: null },
  seq: {
    w: 1920,
    h: 1080,
    tracks: [track('V3', 'video'), track('V2', 'video'), track('V1', 'video'), track('A1', 'audio'), track('A2', 'audio')],
    clips: [],
  },
}

export type PhotoTool = 'move' | 'marquee' | 'lasso' | 'crop' | 'eyedropper' | 'brush' | 'eraser' | 'text' | 'rect' | 'ellipse'
export type PanelId = 'assets' | 'properties' | 'layers' | 'mixer' | 'effects' | 'history'

type Entry = { label: string; doc: Doc; key?: string }
const HISTORY_LIMIT = 80

export const emptyHistory = (): Entry[] => [{ label: 'New project', doc: EMPTY }]

type State = {
  home: boolean
  mode: Mode
  assets: Asset[]
  history: Entry[]
  idx: number
  layerId: string | null
  clipId: string | null
  tool: PhotoTool
  razor: boolean
  snapping: boolean
  brush: { size: number; hardness: number; color: string }
  time: number
  playing: boolean
  pxPerSec: number
  toast: string
  busy: number // imports in progress
  exporting: boolean
  help: boolean // the shortcut list is open
  saved: 'saved' | 'saving' | 'off'
}

export const useStore = create<State>(() => ({
  home: true,
  mode: 'photo',
  assets: [],
  history: emptyHistory(),
  idx: 0,
  layerId: null,
  clipId: null,
  tool: 'move',
  razor: false,
  snapping: true,
  brush: { size: 40, hardness: 80, color: '#ff5a5f' },
  time: 0,
  playing: false,
  pxPerSec: 60,
  toast: '',
  busy: 0,
  exporting: false,
  help: false,
  saved: 'off',
}))

export const get = useStore.getState
export const set = useStore.setState
export const doc = () => get().history[get().idx].doc
export const usePhoto = () => useStore((s) => s.history[s.idx].doc.photo)
export const useSeq = () => useStore((s) => s.history[s.idx].doc.seq)

/**
 * The only way to change the document. Calls that share a `key` inside one gesture
 * (a slider drag, a stroke, a run of typing) collapse into a single undo step.
 */
export function edit(label: string, fn: (d: Doc) => Doc, key?: string) {
  set((s) => {
    const cur = s.history[s.idx]
    const next = fn(cur.doc)
    if (next === cur.doc) return s
    const merge = key !== undefined && cur.key === key
    const kept = s.history.slice(0, merge ? s.idx : s.idx + 1)
    const history = [...kept, { label, doc: next, key }].slice(-HISTORY_LIMIT)
    return { history, idx: history.length - 1 }
  })
}
export function endGesture() {
  const { history, idx } = get()
  if (history[idx].key === undefined) return
  set({ history: history.map((h, i) => (i === idx ? { label: h.label, doc: h.doc } : h)) })
}

export const jump = (i: number) => set((s) => ({ idx: Math.min(Math.max(i, 0), s.history.length - 1) }))
export const undo = () => jump(get().idx - 1)
export const redo = () => jump(get().idx + 1)

export const editPhoto = (label: string, fn: (p: PhotoDoc) => PhotoDoc, key?: string) =>
  edit(label, (d) => ({ ...d, photo: fn(d.photo) }), key)
export const editSeq = (label: string, fn: (s: Sequence) => Sequence, key?: string) =>
  edit(label, (d) => ({ ...d, seq: fn(d.seq) }), key)
export const editClips = (label: string, fn: (c: Clip[]) => Clip[], key?: string) =>
  editSeq(label, (s) => ({ ...s, clips: fn(s.clips) }), key)

export const patchLayer = (id: string, patch: Partial<Layer>, label: string, key?: string) =>
  editPhoto(label, (p) => ({ ...p, layers: p.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as Layer) : l)) }), key)
export const patchClip = (id: string, patch: Partial<Clip>, label: string, key?: string) =>
  editClips(label, (cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)), key)
export const patchTrack = (id: string, patch: Partial<Track>, label: string, key?: string) =>
  editSeq(label, (s) => ({ ...s, tracks: s.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }), key)

export const currentLayer = () => doc().photo.layers.find((l) => l.id === get().layerId)
export const currentClip = () => doc().seq.clips.find((c) => c.id === get().clipId)

let toastTimer = 0
export function toast(msg: string) {
  clearTimeout(toastTimer)
  set({ toast: tr(msg) })
  toastTimer = window.setTimeout(() => set({ toast: '' }), 4000)
}
