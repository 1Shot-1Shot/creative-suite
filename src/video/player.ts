import { getMedia, wake } from '../lib/assets.ts'
import { doc, get, set, toast, useStore } from '../lib/store.ts'
import type { Clip, Sequence } from '../lib/types.ts'
import { titleCanvas } from '../photo/render.ts'
import { scheduleMix, type Mix } from './audio.ts'
import { clampedSource, drawSequence, shotsAt, type Frame } from './render.ts'
import { clipEnd, seqDuration } from './timeline.ts'

/** One <video> per clip near the playhead. Elements outside the window are released. */
export class VideoPool {
  private els = new Map<string, HTMLVideoElement>()

  element(c: Clip): HTMLVideoElement | null {
    let el = this.els.get(c.id)
    if (!el) {
      const asset = get().assets.find((a) => a.id === c.assetId)
      if (!asset) return null
      el = document.createElement('video')
      el.muted = true // sound comes from Web Audio
      el.playsInline = true
      el.preload = 'auto'
      el.src = asset.url
      wake(el)
      this.els.set(c.id, el)
    }
    return el
  }
  frame = (c: Clip): Frame | null => {
    if (c.text) {
      const src = titleCanvas(c.text)
      return { src, w: src.width, h: src.height, natural: true }
    }
    if (c.kind === 'image') {
      const { img } = getMedia(c.assetId)
      return img ? { src: img, w: img.naturalWidth || 512, h: img.naturalHeight || 512 } : null
    }
    const el = this.els.get(c.id)
    return el && el.readyState >= 2 ? { src: el, w: el.videoWidth, h: el.videoHeight } : null
  }
  prune(keep: Set<string>) {
    for (const [id, el] of this.els) {
      if (keep.has(id)) continue
      el.pause()
      el.removeAttribute('src')
      el.load() // drops the decoder and its buffers right away
      this.els.delete(id)
    }
  }
}

const pool = new VideoPool()
let canvas: HTMLCanvasElement | null = null
let ac: AudioContext | null = null
let mix: Mix | null = null
let raf = 0
let origin = { t: 0, ac: 0 }

function sync(seq: Sequence, t: number, playing: boolean) {
  const shown = new Set<string>()
  for (const { clip, prev } of shotsAt(seq, t)) {
    for (const c of [clip, prev]) {
      if (!c || c.kind !== 'video') continue
      shown.add(c.id)
      const el = pool.element(c)
      if (!el) continue
      const want = clampedSource(c, t)
      const holding = want >= c.srcDur - 0.031
      if (playing && !holding) {
        if (el.playbackRate !== c.speed) el.playbackRate = c.speed
        if (Math.abs(el.currentTime - want) > 0.15 * Math.max(1, c.speed) && !el.seeking) el.currentTime = want
        if (el.paused) el.play().catch(() => {}) // rejected when a pause overtakes it
      } else {
        if (!el.paused) el.pause()
        // Seeking before the first frame has loaded can report done with a blank frame
        if (el.readyState < 2) el.onloadeddata = () => get().playing || seek(get().time)
        else if (Math.abs(el.currentTime - want) > 0.001) {
          el.onseeked = draw
          el.currentTime = want
        }
      }
    }
  }
  const near = new Set(shown)
  for (const c of seq.clips) {
    if (c.kind !== 'video' || shown.has(c.id) || clipEnd(c) < t - 1 || c.start > t + 3) continue
    near.add(c.id)
    const el = pool.element(c)
    if (!el) continue
    if (!el.paused) el.pause()
    if (c.start > t && Math.abs(el.currentTime - c.in) > 0.01 && !el.seeking) el.currentTime = c.in // cue up the next cut
  }
  pool.prune(near)
}

function draw() {
  if (canvas) drawSequence(canvas.getContext('2d')!, doc().seq, get().time, pool.frame)
}

function tick() {
  if (!get().playing || !ac) return
  const seq = doc().seq
  const t = Math.max(origin.t, origin.t + ac.currentTime - origin.ac)
  const end = seqDuration(seq)
  if (t >= end) {
    pause()
    seek(end)
    return
  }
  set({ time: t })
  sync(seq, t, true)
  draw()
  raf = requestAnimationFrame(tick)
}

function startAudio() {
  mix?.stop()
  origin = { t: get().time, ac: ac!.currentTime + 0.03 }
  mix = scheduleMix(ac!, doc().seq, origin.t, origin.ac)
}

export async function play() {
  const end = seqDuration(doc().seq)
  if (!end || get().playing) return
  if (get().time >= end - 0.02) set({ time: 0 })
  set({ playing: true })
  try {
    ac ??= new AudioContext()
    await ac.resume()
  } catch (e) {
    set({ playing: false })
    return toast(`Audio could not start: ${(e as Error).message}`)
  }
  if (!get().playing) return
  startAudio()
  raf = requestAnimationFrame(tick)
}
export function pause() {
  if (!get().playing) return
  set({ playing: false })
  cancelAnimationFrame(raf)
  mix?.stop()
  mix = null
  sync(doc().seq, get().time, false)
}
export const togglePlay = () => (get().playing ? pause() : play())

export function seek(t: number) {
  set({ time: Math.max(0, t) })
  if (get().playing && ac) startAudio()
  else {
    sync(doc().seq, get().time, false)
    draw()
  }
}

export function attach(c: HTMLCanvasElement) {
  canvas = c
  seek(get().time)
  const stop = useStore.subscribe((s, prev) => {
    const a = s.history[s.idx].doc.seq
    const b = prev.history[prev.idx].doc.seq
    if (a === b) return
    if (s.playing) a.clips === b.clips ? mix?.setGains(a) : startAudio()
    else {
      // After the current render, so a resized canvas is not wiped once drawn
      requestAnimationFrame(() => {
        if (get().playing) return
        sync(doc().seq, get().time, false)
        draw()
      })
    }
  })
  return () => {
    pause()
    stop()
    pool.prune(new Set())
    canvas = null
  }
}
