import { Blend, Music, Plus } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { doc, editClips, get, set, useSeq, useStore } from '../lib/store.ts'
import type { Clip, Track } from '../lib/types.ts'
import { setSheet } from '../ui/device.ts'
import { tr } from '../ui/i18n.ts'
import { pickMedia, VISUAL } from '../ui/pick.ts'
import { addAudio, insertMain, snapPoints } from './actions.ts'
import { pause, seek } from './player.ts'
import { clipEnd, follow, mainOrder, packMain, placeClip, seqDuration, snap, timecode, trimEnd, trimStart, trimWithin } from './timeline.ts'
import { ClipView } from './Timeline.tsx'

const HOLD_MS = 350
const FAR = 1e5

/** The playhead stays in the middle and the film slides under it. Swipe to scrub, tap to select, hold to move. */
export function PhoneTimeline() {
  const seq = useSeq()
  const px = useStore((s) => s.pxPerSec)
  const clipId = useStore((s) => s.clipId)
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(360)
  const [held, setHeld] = useState<string | null>(null)
  const hold = useRef<{ timer: number; x: number; y: number; drag?: (x: number) => void; drop?: () => void } | null>(null)
  const scrubbing = useRef(false)
  const pinch = useRef<{ d: number; px: number } | null>(null)
  const end = seqDuration(seq)
  const half = width / 2

  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    const gap = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY)
    const start = (e: TouchEvent) => { if (e.touches.length === 2) { cancelHold(); pinch.current = { d: gap(e), px: get().pxPerSec } } }
    const move = (e: TouchEvent) => {
      if (pinch.current && e.touches.length === 2) {
        e.preventDefault()
        set({ pxPerSec: Math.min(300, Math.max(6, (pinch.current.px * gap(e)) / pinch.current.d)) })
      } else if (hold.current?.drag) e.preventDefault() // a held clip follows the finger instead of scrolling
    }
    const stop = (e: TouchEvent) => { if (e.touches.length < 2) pinch.current = null }
    el.addEventListener('touchstart', start, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', stop)
    return () => { ro.disconnect(); el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', stop) }
  }, [])

  useLayoutEffect(() => { box.current!.scrollLeft = get().time * px }, [px, width])
  useEffect(() => useStore.subscribe((s, p) => {
    if (s.time !== p.time && !scrubbing.current && box.current) box.current.scrollLeft = s.time * s.pxPerSec
  }), [])
  const onScroll = () => {
    if (get().playing || pinch.current) return
    const t = Math.min(box.current!.scrollLeft / px, end)
    if (Math.abs(t - get().time) * px < 1) return
    scrubbing.current = true
    seek(t)
    scrubbing.current = false
  }

  function cancelHold() {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
    setHeld(null)
  }
  const down = (e: RPointerEvent, c: Clip) => {
    const { clientX: x, clientY: y } = e
    const begin = () => {
      const h = hold.current
      if (!h) return
      navigator.vibrate?.(12)
      set({ clipId: c.id })
      setHeld(c.id)
      const before = doc().seq.clips
      const order = mainOrder(before)
      let next: Clip | null = null
      h.drag = (now) => {
        const raw = Math.max(0, c.start + (now - x) / px)
        next = { ...c, start: c.track === 'V1' ? raw : snap(raw, snapPoints(c.id), 8 / px) }
        const moved = next
        editClips('Move clip', () => before.map((o) => (o.id === c.id ? moved : o)), 'hold')
      }
      h.drop = () => {
        const moved = next
        if (!moved) return
        if (c.track !== 'V1') return editClips('Move clip', () => placeClip(before, moved), 'hold')
        const middle = (o: Clip) => o.start + o.dur / 2
        const at = order.filter((id) => id !== c.id && middle(before.find((o) => o.id === id)!) < middle(moved)).length
        editClips('Move clip', () => follow(before, packMain(before, order.filter((id) => id !== c.id).toSpliced(at, 0, c.id))), 'hold')
      }
    }
    hold.current = { x, y, timer: window.setTimeout(begin, HOLD_MS) }
  }
  const move = (e: RPointerEvent) => {
    const h = hold.current
    if (!h) return
    if (h.drag) h.drag(e.clientX)
    else if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 8) cancelHold()
  }
  const up = () => { hold.current?.drop?.(); cancelHold() }

  const used = (t: Track) => t.id === 'V1' || seq.clips.some((c) => c.track === t.id)
  const main = mainOrder(seq.clips).map((id) => seq.clips.find((c) => c.id === id)!)
  const step = [0.5, 1, 2, 5, 10, 30, 60, 300].find((s) => s * px >= 60) ?? 600
  return (
    <div className="relative min-h-0 flex-1 bg-base">
      <div
        ref={box} onScroll={onScroll} aria-label={tr('Video Timeline')} role="region" className="no-bar absolute inset-0 overflow-auto overscroll-contain"
        onPointerDown={() => pause()} onPointerMove={move} onPointerUp={up} onPointerCancel={cancelHold}
        onContextMenu={(e) => e.preventDefault()} onClick={() => set({ clipId: null })}
      >
        <div className="relative flex min-h-full flex-col gap-1.5 pb-3" style={{ width: end * px + width }}>
          <div className="relative h-6 shrink-0 text-[10px] text-dim tabular-nums">
            {Array.from({ length: Math.min(400, Math.floor(end / step) + 2) }, (_, i) => <span key={i} className="absolute top-1.5 -translate-x-1/2" style={{ left: half + i * step * px }}>{timecode(i * step).slice(3, 8)}</span>)}
          </div>
          {seq.tracks.filter(used).map((t) => (
            <div key={t.id} data-track={t.id} className={`relative shrink-0 ${t.id === 'V1' ? 'h-16' : 'h-11'} ${t.visible ? '' : 'opacity-40'}`}>
              {seq.clips.filter((c) => c.track === t.id).map((c) => (
                <div key={c.id} className={`absolute inset-y-0 ${held === c.id ? 'z-20 scale-y-110 opacity-80' : ''}`} style={{ left: half, width: 0 }} onPointerDown={(e) => down(e, c)} onClick={(e) => { e.stopPropagation(); set({ clipId: c.id === clipId ? null : c.id }) }}>
                  <ClipView c={c} px={px} selected={c.id === clipId} bare />
                </div>
              ))}
              {t.id === 'V1' && main.slice(1).map((c) => (
                <button type="button" key={c.id} aria-label={`${tr('Transition')} ${c.name}`} className={`absolute top-1/2 z-10 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md shadow ${c.transition.type === 'none' ? 'bg-white text-black' : 'bg-accent text-black'}`} style={{ left: half + c.start * px }} onClick={(e) => { e.stopPropagation(); set({ clipId: c.id }); setSheet('transition') }}><Blend size={15} /></button>
              ))}
              {seq.clips.filter((c) => c.id === clipId && c.track === t.id).map((c) => <Trims key={c.id} c={c} px={px} half={half} />)}
            </div>
          ))}
          {!seq.clips.some((c) => c.kind === 'audio') && main.length > 0 && (
            <button type="button" className="flex h-10 shrink-0 items-center gap-2 rounded-lg bg-raised px-3 text-dim" style={{ marginLeft: half, width: Math.max(150, end * px) }} onClick={async (e) => { e.stopPropagation(); addAudio(await pickMedia('audio/*')) }}><Music size={15} />{tr('Add music')}</button>
          )}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-0.5 -translate-x-1/2 rounded bg-white" />
      <button type="button" aria-label={tr('Add media')} onClick={async () => insertMain(await pickMedia(VISUAL))} className="absolute top-8 right-2 z-30 grid size-12 place-items-center rounded-xl bg-white text-black shadow-lg active:scale-95"><Plus size={26} /></button>
    </div>
  )
}

/** Big white grips just outside the selected clip. */
function Trims({ c, px, half }: { c: Clip; px: number; half: number }) {
  const start = (edge: 'start' | 'end') => (e: RPointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    pause()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const before = doc().seq.clips
    const order = mainOrder(before)
    const isMain = c.track === 'V1'
    const x0 = e.clientX
    const put = (next: Clip, done?: boolean) =>
      editClips('Trim clip', () => {
        const list = before.map((o) => (o.id === c.id ? next : o))
        return isMain && done ? follow(before, packMain(list, order)) : list
      }, 'trim')
    let last: Clip | null = null
    el.onpointermove = (m) => {
      const d = (m.clientX - x0) / px
      const t = snap(edge === 'start' ? c.start + d : clipEnd(c) + d, snapPoints(c.id), 6 / px)
      if (!isMain) last = trimWithin(before, c, edge, t)
      else if (edge === 'end') last = trimEnd(c, t)
      else {
        // Shifted far right so the timeline's zero does not stop hidden footage from being pulled back in
        const far = trimStart({ ...c, start: c.start + FAR }, t + FAR)
        last = { ...far, start: far.start - FAR }
      }
      put(last)
    }
    el.onlostpointercapture = () => {
      el.onpointermove = el.onlostpointercapture = null
      if (last) put(last, true)
    }
  }
  const grip = 'absolute inset-y-0 z-20 grid w-6 touch-none place-items-center bg-white after:h-5 after:w-1 after:rounded after:bg-black/60'
  return (
    <>
      <div data-trim="start" onPointerDown={start('start')} onClick={(e) => e.stopPropagation()} className={`${grip} rounded-l-lg`} style={{ left: half + c.start * px - 24 }} />
      <div data-trim="end" onPointerDown={start('end')} onClick={(e) => e.stopPropagation()} className={`${grip} rounded-r-lg`} style={{ left: half + clipEnd(c) * px }} />
    </>
  )
}
