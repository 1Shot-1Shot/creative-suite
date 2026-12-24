import { Copy, Eye, EyeOff, Headphones, Magnet, Mic, MousePointer2, Scissors, Smile, SplitSquareHorizontal, Trash2, Type, Volume2, VolumeX, FoldHorizontal } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { getMedia, PEAKS_PER_SEC } from '../lib/assets.ts'
import { doc, editClips, get, patchTrack, set, useSeq, useStore } from '../lib/store.ts'
import type { Clip, Track } from '../lib/types.ts'
import { ASSET_MIME } from '../ui/AssetBin.tsx'
import { Icon } from '../ui/controls.tsx'
import { Stickers } from '../ui/Extras.tsx'
import { isTouch, usePhone } from '../ui/device.ts'
import { tr } from '../ui/i18n.ts'
import { addClip, addTitle, cutAt, deleteClip, duplicateClip, snapPoints, split, trackKind } from './actions.ts'
import { seek } from './player.ts'
import { toggleRecording, useRecording } from './record.ts'
import { placeClip, seqDuration, snap, timecode, trimWithin } from './timeline.ts'

const SNAP_PX = 8
const STEPS = [0.1, 0.5, 1, 2, 5, 10, 15, 30, 60, 300, 600]
type Part = 'move' | 'start' | 'end' | 'fadeIn' | 'fadeOut'

const snapped = (t: number, exclude?: string) => (get().snapping ? snap(t, snapPoints(exclude), SNAP_PX / get().pxPerSec) : t)

export function Timeline() {
  const HEAD = usePhone() ? 78 : 128
  const emptyTap = useRef(false)
  const seq = useSeq()
  const px = useStore((s) => s.pxPerSec)
  const razorOn = useStore((s) => s.razor)
  const snapping = useStore((s) => s.snapping)
  const clipId = useStore((s) => s.clipId)
  const recording = useRecording((s) => s.since !== null)
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<((e: RPointerEvent) => void) | null>(null)
  const drop = useRef<(() => void) | null>(null)
  const [port, setPort] = useState({ left: 0, width: 1200 })
  const width = Math.max(port.width - HEAD, (seqDuration(seq) + 20) * px)

  const measure = () => { const el = scroller.current!; setPort({ left: el.scrollLeft, width: el.clientWidth }) }
  useEffect(() => {
    const el = scroller.current!
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      set((s) => ({ pxPerSec: Math.min(400, Math.max(4, s.pxPerSec * Math.exp(-e.deltaY * 0.002))) }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => { ro.disconnect(); el.removeEventListener('wheel', wheel) }
  }, [])
  // Zoom around the playhead
  const lastPx = useRef(px)
  useLayoutEffect(() => {
    scroller.current!.scrollLeft += get().time * (px - lastPx.current)
    lastPx.current = px
  }, [px])
  // Keep the playhead in view while playing
  useEffect(() => useStore.subscribe((s, prev) => {
    const el = scroller.current
    if (!s.playing || s.time === prev.time || !el) return
    const x = s.time * s.pxPerSec
    if (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth - HEAD - 20) el.scrollLeft = x - 40
  }), [])

  const timeAt = (clientX: number) => {
    const el = scroller.current!
    return Math.max(0, (clientX - el.getBoundingClientRect().left - HEAD + el.scrollLeft) / get().pxPerSec)
  }

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const target = e.target as Element
    if (target.closest('[data-head]')) return
    const ruler = target.closest('[data-ruler]')
    const clipEl = target.closest<HTMLElement>('[data-clip]')
    const t0 = timeAt(e.clientX)
    if (ruler) {
      e.currentTarget.setPointerCapture(e.pointerId)
      const scrub = (ev: RPointerEvent) => seek(timeAt(ev.clientX))
      scrub(e)
      drag.current = scrub
      return
    }
    const touch = e.pointerType === 'touch'
    emptyTap.current = touch && !clipEl
    if (!clipEl) return touch ? undefined : set({ clipId: null }) // a finger here may be scrolling; see onClick
    const id = clipEl.dataset.clip!
    if (get().razor) return cutAt(snapped(t0), id)
    const wasSelected = get().clipId === id
    set({ clipId: id })
    if (touch && !wasSelected) return // first tap selects, so swiping across clips still scrolls
    e.currentTarget.setPointerCapture(e.pointerId)
    const part = (target.closest<HTMLElement>('[data-part]')?.dataset.part ?? 'move') as Part
    const before = doc().seq.clips
    const c = before.find((x) => x.id === id)!
    const x0 = e.clientX
    let moved: Clip | null = null
    const live = (label: string, next: Clip) => {
      moved = next
      editClips(label, () => before.map((x) => (x.id === id ? next : x)), 'clip-drag')
    }
    drag.current = (ev) => {
      if (!moved && Math.abs(ev.clientX - x0) < 3 && part !== 'move') return
      if (!moved && part === 'move' && Math.hypot(ev.clientX - x0, ev.clientY - e.clientY) < 3) return
      const t = timeAt(ev.clientX)
      if (part === 'start' || part === 'end') return live('Trim clip', trimWithin(before, c, part, snapped(t, id)))
      if (part === 'fadeIn') return live('Fade in', { ...c, fadeIn: Math.min(Math.max(0, t - c.start), c.dur - c.fadeOut) })
      if (part === 'fadeOut') return live('Fade out', { ...c, fadeOut: Math.min(Math.max(0, c.start + c.dur - t), c.dur - c.fadeIn) })
      const raw = c.start + t - t0
      const a = snapped(raw, id)
      const b = snapped(raw + c.dur, id) - c.dur
      const start = Math.max(0, a !== raw && (b === raw || Math.abs(a - raw) <= Math.abs(b - raw)) ? a : b)
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).find((el) => el instanceof HTMLElement && el.dataset.track) as HTMLElement | undefined
      const track = doc().seq.tracks.find((x) => x.id === over?.dataset.track)
      live('Move clip', { ...c, start, track: track?.kind === trackKind(c.kind) ? track.id : (moved?.track ?? c.track) })
    }
    // Overlaps are only resolved on release, so dragging across clips does not chew them up
    drop.current = () => { if (moved && part === 'move') editClips('Move clip', () => placeClip(before, moved!), 'clip-drag') }
  }
  const onUp = () => { drop.current?.(); drag.current = drop.current = null }

  const stepSec = STEPS.find((s) => s * px >= 75) ?? 1800
  const firstTick = Math.max(0, Math.floor((port.left - HEAD) / px / stepSec))
  const ticks = Array.from({ length: Math.ceil(port.width / px / stepSec) + 3 }, (_, i) => (firstTick + i) * stepSec)
  return (
    <section aria-label="Timeline" className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line px-2">
        <Icon icon={MousePointer2} label="Move tool (V)" pressed={!razorOn} onClick={() => set({ razor: false })} />
        <Icon icon={Scissors} label="Razor tool (C)" pressed={razorOn} onClick={() => set({ razor: true })} />
        <Icon icon={Magnet} label="Snapping (S)" pressed={snapping} onClick={() => set({ snapping: !snapping })} />
        <span className="mx-1 h-4 w-px bg-edge" />
        <Icon icon={SplitSquareHorizontal} label="Split at the playhead (Ctrl+K)" disabled={!seq.clips.length} onClick={split} />
        <Icon icon={Copy} label="Duplicate (Ctrl+D)" disabled={!clipId} onClick={duplicateClip} />
        <Icon icon={Trash2} label="Delete clip (Delete)" disabled={!clipId} onClick={() => deleteClip(false)} />
        <Icon icon={FoldHorizontal} label="Ripple delete: remove and close the gap (Shift+Delete)" disabled={!clipId} onClick={() => deleteClip(true)} />
        <span className="mx-1 h-4 w-px bg-edge" />
        <Icon icon={Type} label="Add text" onClick={() => addTitle()} />
        <Icon icon={Smile} label="Stickers" popoverTarget="video-stickers" />
        <div id="video-stickers" popover="auto" className="m-auto w-96 rounded-lg border border-edge bg-raised p-3 text-ink shadow-xl"><Stickers /></div>
        <Icon icon={Mic} label="Record your voice" pressed={recording} onClick={toggleRecording} />
        <label className="ml-auto flex w-44 min-w-0 shrink items-center gap-2 text-dim">
          {tr('Zoom')}
          <input type="range" min={Math.log(4)} max={Math.log(400)} step={0.01} value={Math.log(px)} onChange={(e) => set({ pxPerSec: Math.exp(+e.target.value) })} />
        </label>
      </div>
      <div ref={scroller} onScroll={measure} className="relative min-h-0 flex-1 overflow-auto bg-base">
        <div className={`relative ${razorOn ? 'cursor-crosshair' : ''}`} style={{ width: width + HEAD }} onClick={() => { if (emptyTap.current) set({ clipId: null }); emptyTap.current = false }} onPointerDown={onDown} onPointerMove={(e) => drag.current?.(e)} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="sticky top-0 z-30 flex h-6 bg-panel pointer-coarse:h-9">
            <div data-head className="sticky left-0 z-10 shrink-0 border-r border-line bg-panel" style={{ width: HEAD }} />
            <div data-ruler className="relative flex-1 cursor-ew-resize touch-none overflow-hidden">
              {ticks.map((t) => (
                <span key={t} className="pointer-events-none absolute bottom-0 h-3 border-l border-edge pl-1 text-[10px] leading-none text-dim tabular-nums" style={{ left: t * px }}>{timecode(t)}</span>
              ))}
            </div>
          </div>
          {seq.tracks.map((tr) => (
            <div
              key={tr.id} data-track={tr.id} className={`relative flex border-b border-line ${tr.kind === 'video' ? 'h-13' : 'h-12'}`}
              onDragOver={(e) => e.dataTransfer.types.includes(ASSET_MIME) && e.preventDefault()}
              onDrop={(e) => {
                const a = get().assets.find((x) => x.id === e.dataTransfer.getData(ASSET_MIME))
                if (a) addClip(a, tr.id, snapped(timeAt(e.clientX)))
              }}
            >
              <TrackHead tr={tr} width={HEAD} />
              <div className={`relative flex-1 bg-panel/40 ${tr.visible ? '' : 'opacity-40'}`}>
                {seq.clips.filter((c) => c.track === tr.id).map((c) => <ClipView key={c.id} c={c} px={px} selected={c.id === clipId} />)}
              </div>
            </div>
          ))}
          <Playhead px={px} head={HEAD} />
        </div>
      </div>
    </section>
  )
}

function Playhead({ px, head }: { px: number; head: number }) {
  const time = useStore((s) => s.time)
  return (
    <div className="pointer-events-none absolute inset-y-0 z-20 w-px bg-red-500" style={{ left: head + time * px }}>
      <div className="sticky top-3 -ml-[5px] h-3 w-[11px] bg-red-500 [clip-path:polygon(0_0,100%_0,100%_50%,50%_100%,0_50%)]" />
    </div>
  )
}

function TrackHead({ tr, width }: { tr: Track; width: number }) {
  const phone = usePhone() // mute and solo for every track are in the mixer
  return (
    <div data-head className="sticky left-0 z-20 flex shrink-0 items-center border-r border-line bg-panel pl-3 max-md:pl-2" style={{ width }}>
      <span className="mr-auto font-semibold">{tr.id}</span>
      {tr.kind === 'video' && <Icon size={13} icon={tr.visible ? Eye : EyeOff} label={`${tr.visible ? 'Hide' : 'Show'} ${tr.id}`} onClick={() => patchTrack(tr.id, { visible: !tr.visible }, 'Track visibility')} />}
      {!(phone && tr.kind === 'video') && <Icon size={13} icon={tr.muted ? VolumeX : Volume2} pressed={tr.muted} label={`Mute ${tr.id}`} onClick={() => patchTrack(tr.id, { muted: !tr.muted }, 'Mute track')} />}
      {!phone && <Icon size={13} icon={Headphones} pressed={tr.solo} label={`Solo ${tr.id}`} onClick={() => patchTrack(tr.id, { solo: !tr.solo }, 'Solo track')} />}
    </div>
  )
}

/** `bare` leaves out the edge and fade handles, for the phone timeline which has its own. */
export const ClipView = memo(function ClipView({ c, px, selected, bare }: { c: Clip; px: number; selected: boolean; bare?: boolean }) {
  const asset = useStore((s) => s.assets.find((a) => a.id === c.assetId))
  const w = c.dur * px
  const audio = c.kind === 'audio'
  const fades = !!asset?.hasAudio
  const keys = [...new Set(Object.values(c.keys).flatMap((ks) => ks.map((k) => k.t)))].filter((t) => t >= 0 && t <= c.dur)
  return (
    <div
      data-clip={c.id} title={c.name}
      className={`absolute inset-y-0.5 overflow-hidden rounded border ${audio ? 'bg-emerald-900' : c.text ? 'bg-amber-800' : c.kind === 'image' ? 'bg-fuchsia-950' : 'bg-indigo-950'} ${selected ? `z-10 border-white ${bare ? 'border-y-2' : 'touch-none'}` : 'border-white/20'}`}
      style={{ left: c.start * px, width: Math.max(2, w) }}
    >
      {asset?.thumb && <div className="absolute inset-0 bg-left bg-repeat-x opacity-45" style={{ backgroundImage: `url(${asset.thumb})`, backgroundSize: 'auto 100%' }} />}
      {fades && <Waveform c={c} w={w} full={audio} />}
      {c.transition.type !== 'none' && <div className="absolute inset-y-0 left-0 border-r border-amber-300 bg-amber-300/35" style={{ width: Math.min(c.transition.dur, c.dur) * px }} title={`Transition: ${c.transition.type}`} />}
      {fades && (
        <svg className="pointer-events-none absolute inset-0 size-full" preserveAspectRatio="none" viewBox={`0 0 ${c.dur} 1`}>
          <path d={`M0 0H${c.fadeIn}L0 1ZM${c.dur} 0H${c.dur - c.fadeOut}L${c.dur} 1Z`} fill="#000" fillOpacity={0.55} />
        </svg>
      )}
      <span className="pointer-events-none sticky left-1 inline-block max-w-full truncate rounded-sm bg-black/50 px-1 text-[11px]">{c.text?.text ?? c.name}{c.speed !== 1 && ` (${Math.round(c.speed * 100)}%)`}</span>
      {keys.map((t) => <span key={t} className="pointer-events-none absolute bottom-0.5 size-1.5 -translate-x-1/2 rotate-45 bg-amber-300" style={{ left: t * px }} />)}
      {!bare && <><div data-part="start" className="absolute inset-y-0 left-0 w-1.5 pointer-coarse:w-4 cursor-ew-resize hover:bg-white/70" />
      <div data-part="end" className="absolute inset-y-0 right-0 w-1.5 pointer-coarse:w-4 cursor-ew-resize hover:bg-white/70" /></>}
      {!bare && fades && selected && w > 40 && (
        <>
          <div data-part="fadeIn" title="Drag to fade in" className="absolute top-0 size-2.5 cursor-ew-resize rounded-full pointer-coarse:size-4 bg-white" style={{ left: Math.min(w - 20, Math.max(isTouch ? 18 : 7, c.fadeIn * px - 5)) }} />
          <div data-part="fadeOut" title="Drag to fade out" className="absolute top-0 size-2.5 cursor-ew-resize rounded-full pointer-coarse:size-4 bg-white" style={{ right: Math.min(w - 20, Math.max(isTouch ? 18 : 7, c.fadeOut * px - 5)) }} />
        </>
      )}
    </div>
  )
})

const Waveform = memo(function Waveform({ c, w, full }: { c: Clip; w: number; full: boolean }) {
  const { peaks } = getMedia(c.assetId)
  if (!peaks) return null
  const n = Math.max(2, Math.min(1500, Math.round(w / 2)))
  const top: string[] = []
  const bottom: string[] = []
  const per = (c.dur * c.speed * PEAKS_PER_SEC) / n
  for (let i = 0; i < n; i++) {
    const from = Math.floor(c.in * PEAKS_PER_SEC + i * per)
    let v = 0
    for (let j = from; j <= from + per && j < peaks.length; j++) v = Math.max(v, peaks[j])
    v = Math.min(1, v * c.volume)
    top.push(`${i},${1 - v}`)
    bottom.unshift(`${i},${1 + v}`)
  }
  return (
    <svg viewBox={`0 0 ${n - 1} 2`} preserveAspectRatio="none" className={`pointer-events-none absolute inset-x-0 bottom-0 w-full ${full ? 'h-full' : 'h-1/2'}`}>
      <polygon points={[...top, ...bottom].join(' ')} fill="#6ee7b7" fillOpacity={0.75} />
    </svg>
  )
})
