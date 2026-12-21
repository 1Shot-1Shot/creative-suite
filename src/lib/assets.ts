import { isTouch } from '../ui/device.ts'
// Imports media and owns everything heavy about it: object URLs, decoded images and audio.
import { doc, get, set, toast } from './store.ts'
import type { Asset, AssetKind } from './types.ts'

type Media = { file?: File; img?: HTMLImageElement; audio?: AudioBuffer; peaks?: Float32Array }
const media = new Map<string, Media>()
export const getMedia = (assetId: string): Media => media.get(assetId) ?? {}
export const PEAKS_PER_SEC = 50

const EXT: Record<string, AssetKind> = {
  mp4: 'video', mov: 'video', webm: 'video', mkv: 'video', m4v: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', flac: 'audio', aac: 'audio',
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image', svg: 'image', avif: 'image', bmp: 'image',
}
function kindOf(f: File): AssetKind | undefined {
  const major = f.type.split('/')[0]
  if (major === 'image' || major === 'video' || major === 'audio') return major
  return EXT[f.name.split('.').pop()!.toLowerCase()]
}

function thumbnail(src: CanvasImageSource, w: number, h: number): string {
  const c = document.createElement('canvas')
  const k = 160 / Math.max(w, h)
  c.width = Math.max(1, Math.round(w * k))
  c.height = Math.max(1, Math.round(h * k))
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return c.toDataURL('image/webp', 0.7)
}

const once = (el: HTMLElement, ok: string) =>
  new Promise<void>((resolve, reject) => {
    el.addEventListener(ok, () => resolve(), { once: true })
    el.addEventListener('error', () => reject(new Error('this browser cannot decode the file')), { once: true })
  })

/** iPhones may not load a first frame until playback is requested, so ask for it if nothing has arrived. */
export function wake(v: HTMLVideoElement) {
  v.load()
  setTimeout(() => { if (v.src && v.readyState < 2) v.play().then(() => v.pause(), () => {}) }, 700)
}

async function probeVideo(url: string) {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.src = url
  wake(v)
  try {
    await once(v, 'loadeddata') // a seek issued any earlier can report done with a blank frame
    if (!Number.isFinite(v.duration)) {
      // Recorded WebM files carry no duration until the browser is pushed to the end
      const changed = once(v, 'durationchange')
      v.currentTime = 1e7
      await changed
    }
    if (!v.videoWidth) throw new Error('it has no picture this browser can decode')
    const seeked = once(v, 'seeked')
    v.currentTime = Math.min(0.5, v.duration / 3)
    await seeked
    return { w: v.videoWidth, h: v.videoHeight, duration: v.duration, thumb: thumbnail(v, v.videoWidth, v.videoHeight) }
  } finally {
    v.removeAttribute('src')
    v.load()
  }
}

// shortcut: whole soundtrack is decoded to RAM (~23 MB per stereo minute), stream it if hour-long sources matter
async function decodeAudio(file: File): Promise<AudioBuffer | undefined> {
  try {
    return await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await file.arrayBuffer())
  } catch {
    return undefined // a silent video lands here too
  }
}

function computePeaks(b: AudioBuffer): Float32Array {
  const data = b.getChannelData(0)
  const step = Math.floor(b.sampleRate / PEAKS_PER_SEC)
  const out = new Float32Array(Math.ceil(data.length / step))
  for (let i = 0; i < data.length; i++) {
    const v = Math.abs(data[i])
    const p = (i / step) | 0
    if (v > out[p]) out[p] = v
  }
  return out
}

async function loadImage(url: string) {
  const img = new Image()
  img.src = url
  await img.decode().catch(() => { throw new Error('this browser cannot decode the file') })
  return img
}

async function loadAudio(m: Media, file: File) {
  m.audio = await decodeAudio(file)
  if (m.audio) m.peaks = computePeaks(m.audio)
}

/** Brings back an asset saved in an earlier visit under a new object URL. */
export async function restoreAsset(a: Asset, file: File): Promise<Asset> {
  const url = URL.createObjectURL(file)
  const m: Media = { file }
  if (a.kind === 'image') m.img = await loadImage(url)
  else if (a.hasAudio) await loadAudio(m, file)
  media.set(a.id, m)
  return { ...a, url }
}

export function forgetAll() {
  for (const a of get().assets) URL.revokeObjectURL(a.url)
  media.clear()
}

async function importFile(file: File): Promise<Asset> {
  const kind = kindOf(file)
  if (!kind) throw new Error('not an image, video or audio file')
  const url = URL.createObjectURL(file)
  try {
    const asset: Asset = { id: crypto.randomUUID(), kind, name: file.name, url, thumb: '', w: 0, h: 0, duration: 0, hasAudio: false }
    const m: Media = { file }
    if (kind === 'image') {
      const img = (m.img = await loadImage(url))
      asset.w = img.naturalWidth || 512 // SVGs may have no intrinsic size
      asset.h = img.naturalHeight || 512
      asset.thumb = thumbnail(img, asset.w, asset.h)
    } else {
      if (kind === 'video') Object.assign(asset, await probeVideo(url))
      await loadAudio(m, file)
      if (kind === 'audio') {
        if (!m.audio) throw new Error('this browser cannot decode the file')
        asset.duration = m.audio.duration
      }
      asset.hasAudio = !!m.audio
    }
    media.set(asset.id, m)
    set((s) => ({ assets: [...s.assets, asset] }))
    return asset
  } catch (e) {
    URL.revokeObjectURL(url)
    throw e
  }
}

/** Returns the assets that could be read, in order. */
export async function importFiles(files: Iterable<File>): Promise<Asset[]> {
  const list = [...files] // copied now: clearing the file input empties its list
  const errors: string[] = []
  const added: Asset[] = []
  set((s) => ({ busy: s.busy + list.length }))
  // One at a time: decoding several large videos together can exhaust memory
  for (const f of list) {
    try {
      added.push(await importFile(f))
    } catch (e) {
      errors.push(`${f.name}: ${(e as Error).message}`)
    } finally {
      set((s) => ({ busy: s.busy - 1 }))
    }
  }
  if (errors.length) toast(`Could not import ${errors.join('; ')}`)
  return added
}

/** Frees the file for good. Its clips leave every history step, so Undo can never bring back a dead reference. */
export function deleteAsset(id: string) {
  const asset = get().assets.find((a) => a.id === id)
  if (!asset) return
  const used = doc().seq.clips.filter((c) => c.assetId === id).length
  if (used && !confirm(`"${asset.name}" is used by ${used} clip(s) on the timeline. Delete it and them? This cannot be undone.`)) return
  set((s) => ({
    assets: s.assets.filter((a) => a.id !== id),
    history: s.history.map((h) =>
      h.doc.seq.clips.some((c) => c.assetId === id)
        ? { ...h, doc: { ...h.doc, seq: { ...h.doc.seq, clips: h.doc.seq.clips.filter((c) => c.assetId !== id) } } }
        : h,
    ),
  }))
  URL.revokeObjectURL(asset.url)
  media.delete(id)
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

/** Phones: the system share sheet, which can save to the gallery. Resolves false when it is not available. */
export async function share(blob: Blob, name: string): Promise<boolean> {
  const files = [new File([blob], name, { type: blob.type })]
  if (!isTouch || !navigator.canShare?.({ files })) return false
  try {
    await navigator.share({ files })
    return true
  } catch (e) {
    return (e as Error).name === 'AbortError' // closed by the user, so do not save a copy anyway
  }
}
