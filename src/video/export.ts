import coreURL from '@ffmpeg/core?url'
import wasmURL from '@ffmpeg/core/wasm?url'
import { FFmpeg } from '@ffmpeg/ffmpeg'
import type { Sequence } from '../lib/types.ts'
import { getMedia } from '../lib/assets.ts'
import { scheduleMix } from './audio.ts'
import { VideoPool } from './player.ts'
import { clampedSource, drawSequence, shotsAt } from './render.ts'
import { clipEnd, seqDuration } from './timeline.ts'

export type ExportOptions = {
  res: 720 | 1080
  fps: 30 | 60
  encoder: 'auto' | 'x264'
  signal: AbortSignal
  onProgress: (ratio: number, stage: string) => void
}

function seekTo(el: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error('A video clip stopped responding while rendering.')), 15_000)
    const finish = (err?: Error) => {
      clearTimeout(timer)
      el.onseeked = el.onloadeddata = el.onerror = null
      err ? reject(err) : resolve()
    }
    const go = () => {
      if (Math.abs(el.currentTime - t) < 1e-4) return finish()
      el.onseeked = () => finish()
      el.currentTime = t
    }
    el.onerror = () => finish(new Error('A video clip could not be decoded.'))
    if (el.readyState >= 2) go()
    else el.onloadeddata = go
  })
}

async function hardwareConfig(w: number, h: number, fps: number): Promise<VideoEncoderConfig | null> {
  if (!('VideoEncoder' in window)) return null
  for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
    const config: VideoEncoderConfig = {
      codec, width: w, height: h, framerate: fps, avc: { format: 'annexb' },
      bitrate: w * h * fps * (fps > 30 ? 0.12 : 0.16),
    }
    if ((await VideoEncoder.isConfigSupported(config).catch(() => null))?.supported) return config
  }
  return null
}

const join = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

/** 16-bit stereo WAV, the simplest thing to hand to FFmpeg. */
function wav(b: AudioBuffer): Uint8Array {
  const [l, r] = [b.getChannelData(0), b.getChannelData(1)]
  const v = new DataView(new ArrayBuffer(44 + b.length * 4))
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF'); v.setUint32(4, 36 + b.length * 4, true); str(8, 'WAVEfmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true)
  v.setUint32(24, b.sampleRate, true); v.setUint32(28, b.sampleRate * 4, true)
  v.setUint16(32, 4, true); v.setUint16(34, 16, true)
  str(36, 'data'); v.setUint32(40, b.length * 4, true)
  for (let i = 0, o = 44; i < b.length; i++, o += 4) {
    v.setInt16(o, Math.max(-1, Math.min(1, l[i])) * 32767, true)
    v.setInt16(o + 2, Math.max(-1, Math.min(1, r[i])) * 32767, true)
  }
  return new Uint8Array(v.buffer)
}

// shortcut: footage, stream and MP4 live in RAM, so very long exports can hit the tab's limit; stream to disk if needed
export async function exportVideo(seq: Sequence, o: ExportOptions): Promise<Blob> {
  const k = o.res / Math.min(seq.w, seq.h)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((seq.w * k) / 2) * 2
  canvas.height = Math.round((seq.h * k) / 2) * 2
  const ctx = canvas.getContext('2d')!
  const duration = seqDuration(seq)
  const frames = Math.max(1, Math.round(duration * o.fps))
  const pool = new VideoPool()
  const ff = new FFmpeg()
  const log: string[] = []
  ff.on('log', ({ message }) => { log.push(message); if (log.length > 20) log.shift() })
  const run = async (args: string[]) => {
    if (await ff.exec(args)) throw new Error(`FFmpeg failed: ${log.slice(-3).join(' ')}`)
  }
  let encoder: VideoEncoder | null = null

  try {
    o.onProgress(0, 'Loading FFmpeg')
    await ff.load({ coreURL: new URL(coreURL, location.href).href, wasmURL: new URL(wasmURL, location.href).href })

    const stream: Uint8Array[] = [] // H.264 Annex B, whichever encoder made it
    const config = o.encoder === 'auto' ? await hardwareConfig(canvas.width, canvas.height, o.fps) : null
    let failure: Error | null = null
    if (config) {
      encoder = new VideoEncoder({
        output: (c) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); stream.push(b) },
        error: (e) => { failure = e },
      })
      encoder.configure(config)
    }
    let batch = 0
    const flushBatch = async () => {
      if (!batch) return
      await run(['-framerate', `${o.fps}`, '-i', 'f%03d.jpg', '-frames:v', `${batch}`,
        '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-bf', '0',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-f', 'h264', '-y', 'part.h264'])
      stream.push((await ff.readFile('part.h264')) as Uint8Array)
      batch = 0
    }

    for (let i = 0; i < frames; i++) {
      o.signal.throwIfAborted()
      if (failure) throw failure
      const t = Math.min((i + 0.5) / o.fps, duration - 1e-4) // mid-frame, so rounding never lands on the wrong one
      const shown = shotsAt(seq, t).flatMap((s) => (s.prev ? [s.prev, s.clip] : [s.clip])).filter((c) => c.kind === 'video')
      await Promise.all(shown.map((c) => {
        const el = pool.element(c)
        if (!el) throw new Error(`The source for "${c.name}" is missing.`)
        return seekTo(el, clampedSource(c, t))
      }))
      pool.prune(new Set(shown.map((c) => c.id)))
      drawSequence(ctx, seq, t, pool.frame)
      if (encoder) {
        const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / o.fps), duration: Math.round(1e6 / o.fps) })
        encoder.encode(frame, { keyFrame: i % (o.fps * 2) === 0 })
        frame.close()
        while (encoder.encodeQueueSize > 4 && !failure) await new Promise((r) => setTimeout(r, 2))
      } else {
        const jpg = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.95))
        if (!jpg) throw new Error('A frame could not be captured.')
        await ff.writeFile(`f${String(batch++).padStart(3, '0')}.jpg`, new Uint8Array(await jpg.arrayBuffer()))
        if (batch === 60) await flushBatch()
      }
      o.onProgress((0.92 * (i + 1)) / frames, `Rendering frame ${i + 1} of ${frames}`)
    }
    if (encoder) {
      await encoder.flush()
      if (failure) throw failure
    } else await flushBatch()

    o.signal.throwIfAborted()
    o.onProgress(0.93, 'Mixing audio')
    await ff.writeFile('v.h264', join(stream))
    const audio: string[] = []
    if (seq.clips.some((c) => getMedia(c.assetId).audio && clipEnd(c) > 0)) {
      const off = new OfflineAudioContext(2, Math.ceil(duration * 48000), 48000)
      scheduleMix(off, seq, 0, 0)
      await ff.writeFile('a.wav', wav(await off.startRendering()))
      audio.push('-i', 'a.wav')
    }
    o.signal.throwIfAborted()
    o.onProgress(0.96, 'Writing MP4')
    await run(['-framerate', `${o.fps}`, '-f', 'h264', '-i', 'v.h264', ...audio, '-c:v', 'copy',
      ...(audio.length ? ['-c:a', 'aac', '-b:a', '192k'] : []), '-movflags', '+faststart', '-y', 'out.mp4'])
    const out = (await ff.readFile('out.mp4')) as Uint8Array<ArrayBuffer>
    o.onProgress(1, 'Done')
    return new Blob([out], { type: 'video/mp4' })
  } finally {
    if (encoder && encoder.state !== 'closed') encoder.close()
    pool.prune(new Set())
    ff.terminate()
  }
}
