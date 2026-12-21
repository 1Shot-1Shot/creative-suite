import { getMedia } from '../lib/assets.ts'
import type { Sequence } from '../lib/types.ts'
import { clipEnd, clipGain, sourceTime, trackGain } from './timeline.ts'

export type Mix = { stop: () => void; setGains: (s: Sequence) => void }

/** Schedules every audible clip from `from` onward. Works on a live or an offline context. */
export function scheduleMix(ac: BaseAudioContext, seq: Sequence, from: number, at = ac.currentTime): Mix {
  const tracks = new Map(
    seq.tracks.map((t) => {
      const g = ac.createGain()
      g.gain.value = trackGain(seq.tracks, t.id)
      g.connect(ac.destination)
      return [t.id, g]
    }),
  )
  const sources: AudioBufferSourceNode[] = []
  for (const c of seq.clips) {
    const { audio } = getMedia(c.assetId)
    const end = clipEnd(c)
    if (!audio || end <= from) continue
    const first = Math.max(from, c.start)
    const src = ac.createBufferSource()
    src.buffer = audio
    src.playbackRate.value = c.speed
    const g = ac.createGain()
    const when = (t: number) => at + t - from
    g.gain.setValueAtTime(clipGain(c, first), when(first))
    const fadeOutAt = end - Math.min(c.fadeOut, c.dur - Math.min(c.fadeIn, c.dur))
    for (const t of [c.start + Math.min(c.fadeIn, c.dur), fadeOutAt, end])
      if (t > first) g.gain.linearRampToValueAtTime(clipGain(c, t), when(t))
    src.connect(g).connect(tracks.get(c.track)!)
    src.start(when(first), sourceTime(c, first), (end - first) * c.speed)
    sources.push(src)
  }
  return {
    stop: () => {
      sources.forEach((s) => s.stop())
      tracks.forEach((g) => g.disconnect())
    },
    setGains: (s) => tracks.forEach((g, id) => g.gain.setTargetAtTime(trackGain(s.tracks, id), ac.currentTime, 0.01)),
  }
}
