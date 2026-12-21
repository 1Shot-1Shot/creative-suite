import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { editSeq, get, useSeq, useStore } from '../lib/store.ts'
import { Icon } from '../ui/controls.tsx'
import { attach, pause, seek, togglePlay } from './player.ts'
import { seqDuration, timecode } from './timeline.ts'

const SHAPES: Record<string, [number, number]> = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] }
export const step = (frames: number) => { pause(); seek(Math.round(get().time * 30 + frames) / 30) }

const Timecode = () => <output className="w-20 text-sm md:w-24 text-accent tabular-nums">{timecode(useStore((s) => s.time))}</output>

export function Monitor() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const seq = useSeq()
  const playing = useStore((s) => s.playing)
  const end = seqDuration(seq)
  useEffect(() => attach(canvas.current!), [])
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-base">
      <div className="relative m-1.5 min-h-0 md:m-3 flex-1">
        <canvas ref={canvas} width={seq.w} height={seq.h} aria-label="Program monitor" className="absolute inset-0 size-full object-contain" />
        {!seq.clips.length && <p className="pointer-events-none absolute inset-0 grid place-items-center text-center text-sm text-dim">Add a video, image or sound from the project assets.</p>}
      </div>
      <div className="flex h-10 shrink-0 items-center justify-center gap-1 border-t border-line bg-panel px-2 pointer-coarse:h-12 md:px-3">
        <Timecode />
        <span className="mx-auto flex">
          <Icon icon={SkipBack} label="Go to start (Home)" onClick={() => seek(0)} />
          <Icon icon={ChevronLeft} label="Previous frame (Left arrow)" onClick={() => step(-1)} />
          <Icon icon={playing ? Pause : Play} size={18} label={playing ? 'Pause (Space)' : 'Play (Space)'} disabled={!end} onClick={togglePlay} />
          <Icon icon={ChevronRight} label="Next frame (Right arrow)" onClick={() => step(1)} />
          <Icon icon={SkipForward} label="Go to end (End)" onClick={() => seek(end)} />
        </span>
        <select aria-label="Frame shape" className="field" value={Object.keys(SHAPES).find((k) => SHAPES[k][0] === seq.w && SHAPES[k][1] === seq.h)} onChange={(e) => { const [w, h] = SHAPES[e.target.value]; editSeq('Frame shape', (s) => ({ ...s, w, h })) }}>
          {Object.keys(SHAPES).map((k) => <option key={k}>{k}</option>)}
        </select>
        <span className="hidden w-24 text-right text-dim tabular-nums md:block">{timecode(end)}</span>
      </div>
    </div>
  )
}
