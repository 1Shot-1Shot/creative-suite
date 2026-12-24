import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, useRef, type PointerEvent as RPointerEvent, type RefObject } from 'react'
import { currentClip, doc, editSeq, get, set, useSeq, useStore } from '../lib/store.ts'
import type { Point } from '../lib/types.ts'
import { Icon } from '../ui/controls.tsx'
import { usePhone } from '../ui/device.ts'
import { textDir, tr } from '../ui/i18n.ts'
import { clipAtPlayhead, setAnim } from './actions.ts'
import { attach, pause, seek, togglePlay } from './player.ts'
import { animValue, clipEnd, seqDuration, timecode } from './timeline.ts'

export const RATIOS: Record<string, [number, number]> = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350] }
export const setRatio = (k: string) => { const [w, h] = RATIOS[k]; editSeq('Frame shape', (s) => ({ ...s, w, h })) }
export const step = (frames: number) => { pause(); seek(Math.round(get().time * 30 + frames) / 30) }

const Timecode = () => <output className="w-20 text-sm md:w-24 text-accent tabular-nums">{timecode(useStore((s) => s.time))}</output>

export function Monitor() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const seq = useSeq()
  const playing = useStore((s) => s.playing)
  const end = seqDuration(seq)
  const phone = usePhone()
  const touch = useDirectMove(canvas)
  useEffect(() => attach(canvas.current!), [])
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-base">
      <div className="relative m-1.5 min-h-0 md:m-3 flex-1">
        <canvas ref={canvas} width={seq.w} height={seq.h} aria-label="Program monitor" className="absolute inset-0 size-full touch-none object-contain" {...touch} />
        {!seq.clips.length && <p dir={textDir} className="pointer-events-none absolute inset-0 grid place-items-center text-center text-sm text-dim">{tr('Add a video, image or sound from the project assets.')}</p>}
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
        {!phone && <select aria-label="Frame shape" className="field" value={Object.keys(RATIOS).find((k) => RATIOS[k][0] === seq.w && RATIOS[k][1] === seq.h)} onChange={(e) => setRatio(e.target.value)}>
          {Object.keys(RATIOS).map((k) => <option key={k}>{k}</option>)}
        </select>}
        <span className="w-20 text-right text-dim tabular-nums md:w-24">{timecode(end)}</span>
      </div>
    </div>
  )
}

/** Drag the selected clip on the picture itself; two fingers also resize and rotate it. */
function useDirectMove(canvas: RefObject<HTMLCanvasElement | null>) {
  const fingers = useRef(new Map<number, Point>())
  const from = useRef<{ x: number; y: number; dist: number; angle: number; v: { x: number; y: number; scale: number; rotation: number } } | null>(null)
  const read = () => {
    const [a, b = a] = [...fingers.current.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y), angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }
  }
  const target = () => {
    const c = currentClip()
    const t = get().time
    return c && c.kind !== 'audio' && t >= c.start && t <= clipEnd(c) ? c : undefined
  }
  const rebase = () => {
    const c = target()
    const t = get().time
    from.current = c && fingers.current.size
      ? { ...read(), v: { x: animValue(c, 'x', t), y: animValue(c, 'y', t), scale: animValue(c, 'scale', t), rotation: animValue(c, 'rotation', t) } }
      : null
  }
  const lift = (e: RPointerEvent) => { fingers.current.delete(e.pointerId); rebase() }
  return {
    onPointerDown: (e: RPointerEvent<HTMLCanvasElement>) => {
      if (e.isPrimary) fingers.current.clear()
      e.currentTarget.setPointerCapture(e.pointerId)
      pause()
      if (!target()) { const c = clipAtPlayhead(); if (c) set({ clipId: c.id }) }
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      rebase()
    },
    onPointerMove: (e: RPointerEvent) => {
      if (!fingers.current.has(e.pointerId)) return
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const c = target()
      const f = from.current
      if (!c || !f) return
      const now = read()
      if (fingers.current.size === 1 && Math.hypot(now.x - f.x, now.y - f.y) < 4) return // a tap only selects
      const { w, h } = doc().seq
      const r = canvas.current!.getBoundingClientRect()
      const k = Math.min(r.width / w, r.height / h)
      const next = { x: Math.round(f.v.x + (now.x - f.x) / k), y: Math.round(f.v.y + (now.y - f.y) / k) }
      if (fingers.current.size < 2 || !f.dist) return setAnim(c, next, 'Move', 'direct')
      // Rotation only starts past a small twist, so a plain pinch stays level
      const twist = ((now.angle - f.angle + 540) % 360) - 180
      setAnim(c, { ...next, scale: Math.min(4, Math.max(0.05, (f.v.scale * now.dist) / f.dist)), rotation: Math.abs(twist) > 8 ? Math.round(f.v.rotation + twist) : f.v.rotation }, 'Move', 'direct')
    },
    onPointerUp: lift,
    onPointerCancel: lift,
  }
}
