import { ChevronLeft, ChevronRight, Diamond, Expand, FlipHorizontal2, Headphones, RotateCw, Shrink, Volume2, VolumeX } from 'lucide-react'
import { editClips, editSeq, patchClip, patchTrack, useSeq, useStore } from '../lib/store.ts'
import type { AnimProp, AnimType, Clip, TransitionType } from '../lib/types.ts'
import { TextFields } from '../photo/PhotoProperties.tsx'
import { tr } from '../ui/i18n.ts'
import { Chips, Hint, Icon, NumberField, Panel, Row, Slider } from '../ui/controls.tsx'
import { ApplyToAll } from '../ui/SidePanels.tsx'
import { fitClip, setAnim, turnClip } from './actions.ts'
import { seek } from './player.ts'
import { animValue, follow, KEY_EPS, keyAt, setKey, setSpeed, trimWithin } from './timeline.ts'

const TRANSITIONS: Record<TransitionType, string> = { none: 'None', dissolve: 'Cross dissolve', dip: 'Dip to black', slideLeft: 'Slide left', slideRight: 'Slide right' }

export function ClipProperties() {
  const clipId = useStore((s) => s.clipId)
  const seq = useSeq()
  const c = seq.clips.find((x) => x.id === clipId)
  return (
    <Panel id="properties" title="Properties">
      {!c ? <><Hint>Select a clip on the timeline to edit it.</Hint><h3 className="mt-2 font-semibold">{tr('Background')}</h3><BackgroundFields /></> : <Fields c={c} w={seq.w} h={seq.h} />}
    </Panel>
  )
}

export const useHasAudio = (c?: Clip) => useStore((s) => !!s.assets.find((a) => a.id === c?.assetId)?.hasAudio)

function Fields({ c, w, h }: { c: Clip; w: number; h: number }) {
  const hasAudio = useHasAudio(c)
  return (
    <>
      <p className="truncate font-semibold">{c.text?.text ?? c.name}</p>
      {c.text && <TitleFields c={c} />}
      <SpeedFields c={c} />
      {hasAudio && <SoundFields c={c} />}
      {c.kind !== 'audio' && (
        <>
          <h3 className="mt-2 font-semibold">{tr('Motion')}</h3>
          <MotionFields c={c} w={w} h={h} />
          <h3 className="mt-2 font-semibold">{tr('Animation')}</h3>
          <AnimationFields c={c} />
          <h3 className="mt-2 font-semibold">{tr('Transition in')}</h3>
          <TransitionFields c={c} />
        </>
      )}
    </>
  )
}

export const TitleFields = ({ c }: { c: Clip }) => (
  <TextFields l={c.text!} p={(patch, label, key) => patchClip(c.id, { text: { ...c.text!, ...patch } }, label, key)} />
)

export function SpeedFields({ c }: { c: Clip }) {
  return (
    <>
      {c.kind !== 'image' && (
        <Slider label="Speed %" min={10} max={800} reset={100} value={c.speed * 100} onChange={(v) => editClips('Clip speed', (cs) => follow(cs, setSpeed(cs, c.id, v / 100)), 'speed')} />
      )}
      <Row label="Duration">
        <NumberField label="Duration in seconds" value={c.dur} min={0.04} onChange={(d) => editClips('Clip duration', (cs) => cs.map((x) => (x.id === c.id ? trimWithin(cs, x, 'end', x.start + d) : x)))} /> {tr('sec')}
      </Row>
    </>
  )
}

export function SoundFields({ c }: { c: Clip }) {
  return (
        <>
          <Slider label="Volume %" min={0} max={200} reset={100} value={c.volume * 100} onChange={(v) => patchClip(c.id, { volume: v / 100 }, 'Clip volume', 'volume')} />
          <Slider label="Fade in" min={0} max={Math.min(10, c.dur - c.fadeOut)} step={0.1} value={c.fadeIn} onChange={(fadeIn) => patchClip(c.id, { fadeIn }, 'Fade in', 'fadeIn')} />
          <Slider label="Fade out" min={0} max={Math.min(10, c.dur - c.fadeIn)} step={0.1} value={c.fadeOut} onChange={(fadeOut) => patchClip(c.id, { fadeOut }, 'Fade out', 'fadeOut')} />
        </>
  )
}

const ANIMS: [AnimType | 'none', string][] = [['none', 'None'], ['fade', 'Fade'], ['pop', 'Pop'], ['rise', 'Slide up']]
export function AnimationFields({ c }: { c: Clip }) {
  const set = (k: 'animIn' | 'animOut') => (v: AnimType | 'none') => patchClip(c.id, { [k]: v === 'none' ? undefined : v }, 'Animation')
  return (
    <>
      <p className="text-dim">{tr('Entrance')}</p>
      <Chips options={ANIMS} value={c.animIn ?? 'none'} onPick={set('animIn')} />
      <p className="text-dim">{tr('Exit')}</p>
      <Chips options={ANIMS} value={c.animOut ?? 'none'} onPick={set('animOut')} />
    </>
  )
}

/** What fills the frame where the picture does not reach. */
export function BackgroundFields() {
  const { bg } = useSeq()
  const color = bg && bg !== 'blur' ? bg : undefined
  const put = (bg: string | undefined, key?: string) => editSeq('Background', (s) => ({ ...s, bg }), key)
  return (
    <>
      <Chips options={[['none', 'Black'], ['blur', 'Blurred picture'], ['#ffffff', 'White']]} value={bg ?? 'none'} onPick={(v) => put(v === 'none' ? undefined : v)} />
      <Row label="Color"><input type="color" value={color ?? '#000000'} onChange={(e) => put(e.target.value, 'bg')} /></Row>
    </>
  )
}

export function MotionFields({ c, w, h }: { c: Clip; w: number; h: number }) {
  const tool = 'btn pointer-coarse:h-12'
  return (
        <>
          <div className="grid grid-cols-2 gap-1.5 pointer-coarse:gap-2">
            {!c.text && <button type="button" className={tool} onClick={() => fitClip(c, true)}><Expand size={15} />{tr('Fill frame')}</button>}
            {!c.text && <button type="button" className={tool} onClick={() => fitClip(c, false)}><Shrink size={15} />{tr('Fit frame')}</button>}
            <button type="button" className={tool} onClick={() => turnClip(c)}><RotateCw size={15} />{tr('Rotate')}</button>
            <button type="button" className={tool} onClick={() => patchClip(c.id, { flip: !c.flip }, 'Mirror')}><FlipHorizontal2 size={15} />{tr('Mirror')}</button>
          </div>
          <Anim c={c} p="x" label="Position X" min={-w} max={w} />
          <Anim c={c} p="y" label="Position Y" min={-h} max={h} />
          <Anim c={c} p="scale" label="Scale %" min={0} max={400} unit={100} reset={100} />
          <Anim c={c} p="rotation" label="Rotation" min={-360} max={360} />
          <Anim c={c} p="opacity" label="Opacity %" min={0} max={100} unit={100} reset={100} />
        </>
  )
}

export function TransitionFields({ c }: { c: Clip }) {
  return (
        <>
          <Chips options={Object.entries(TRANSITIONS) as [TransitionType, string][]} value={c.transition.type} onPick={(type) => patchClip(c.id, { transition: { ...c.transition, type } }, 'Transition')} />
          {c.transition.type !== 'none' && (
            <Slider label="Length" min={0.1} max={Math.min(5, c.dur)} step={0.1} reset={1} value={c.transition.dur} onChange={(dur) => patchClip(c.id, { transition: { ...c.transition, dur } }, 'Transition length', 'trdur')} />
          )}
          <ApplyToAll what="transition" />
        </>
  )
}

/** A slider that writes a keyframe at the playhead once the property is animated. */
function Anim({ c, p, label, min, max, unit = 1, reset = 0 }: { c: Clip; p: AnimProp; label: string; min: number; max: number; unit?: number; reset?: number }) {
  const time = useStore((s) => s.time)
  const t = Math.min(c.dur, Math.max(0, time - c.start))
  const keys = c.keys[p]
  const here = keyAt(keys, t)
  const value = animValue(c, p, c.start + t)
  const put = (ks: Clip['keys'][AnimProp], label: string) => patchClip(c.id, { keys: { ...c.keys, [p]: ks } }, label)
  const change = (v: number) => setAnim(c, { [p]: v / unit }, label, p)
  const toggle = () => {
    if (!here) return put(setKey(keys, t, value), `Add keyframe: ${label}`)
    const rest = keys!.filter((k) => k !== here)
    // Removing the last keyframe keeps the value on screen
    patchClip(c.id, { keys: { ...c.keys, [p]: rest }, base: rest.length ? c.base : { ...c.base, [p]: here.v } }, `Remove keyframe: ${label}`)
  }
  const prev = keys?.findLast((k) => k.t < t - KEY_EPS && k.t >= 0)
  const next = keys?.find((k) => k.t > t + KEY_EPS && k.t <= c.dur)
  return (
    <div>
      <Slider label={label} min={min} max={max} reset={reset} value={value * unit} onChange={change}>
        <button type="button" aria-pressed={!!here} aria-label={`${here ? 'Remove' : 'Add'} ${label} keyframe`} title={`${here ? 'Remove' : 'Add'} keyframe at the playhead`} onClick={toggle} className={here ? 'text-amber-300' : keys?.length ? 'text-ink' : 'text-dim hover:text-ink'}>
          <Diamond size={11} fill={here ? 'currentColor' : 'none'} />
        </button>
      </Slider>
      {!!keys?.length && (
        <div className="flex items-center justify-end text-[11px] text-dim">
          {keys.length} keyframe{keys.length > 1 && 's'}
          <Icon size={12} icon={ChevronLeft} label={`Previous ${label} keyframe`} disabled={!prev} onClick={() => seek(c.start + prev!.t)} />
          <Icon size={12} icon={ChevronRight} label={`Next ${label} keyframe`} disabled={!next} onClick={() => seek(c.start + next!.t)} />
        </div>
      )}
    </div>
  )
}

export function Mixer() {
  const { tracks } = useSeq()
  return (
    <Panel id="mixer" title="Audio mixer">
      {tracks.map((t) => (
        <div key={t.id} className="flex items-center gap-1">
          <span className="w-6 font-semibold">{t.id}</span>
          <input type="range" aria-label={`${t.id} volume`} min={0} max={150} value={t.volume * 100} onDoubleClick={() => patchTrack(t.id, { volume: 1 }, 'Track volume')} onChange={(e) => patchTrack(t.id, { volume: +e.target.value / 100 }, 'Track volume', `vol:${t.id}`)} />
          <span className="w-14 shrink-0 whitespace-nowrap text-right text-dim tabular-nums">{t.volume ? `${(20 * Math.log10(t.volume)).toFixed(1)}` : '−∞'} dB</span>
          <Icon size={13} icon={t.muted ? VolumeX : Volume2} pressed={t.muted} label={`Mute ${t.id} in mixer`} onClick={() => patchTrack(t.id, { muted: !t.muted }, 'Mute track')} />
          <Icon size={13} icon={Headphones} pressed={t.solo} label={`Solo ${t.id} in mixer`} onClick={() => patchTrack(t.id, { solo: !t.solo }, 'Solo track')} />
        </div>
      ))}
    </Panel>
  )
}
