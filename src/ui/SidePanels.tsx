import { RotateCcw } from 'lucide-react'
import { jump, NEUTRAL_FX, patchClip, patchLayer, usePhoto, useSeq, useStore } from '../lib/store.ts'
import type { Fx } from '../lib/types.ts'
import { tr } from './i18n.ts'
import { Hint, Icon, Panel, Slider } from './controls.tsx'

const FIELDS: [keyof Fx, string, number, number, number][] = [
  ['exposure', 'Exposure', -3, 3, 0.05],
  ['brightness', 'Brightness', -100, 100, 1],
  ['contrast', 'Contrast', -100, 100, 1],
  ['saturation', 'Saturation', -100, 100, 1],
  ['hue', 'Hue', -180, 180, 1],
  ['blur', 'Gaussian blur', 0, 60, 0.5],
  ['sharpen', 'Sharpen', 0, 100, 1],
  ['vignette', 'Vignette', 0, 100, 1],
]
const LOOKS: Record<string, Partial<Fx>> = {
  Cinematic: { contrast: 18, saturation: -18, exposure: -0.1, vignette: 45 },
  Vivid: { contrast: 12, saturation: 40, sharpen: 15 },
  'B&W': { saturation: -100, contrast: 15 },
  Faded: { contrast: -22, brightness: 10, saturation: -25 },
  Noir: { saturation: -100, contrast: 45, exposure: -0.3, vignette: 70 },
  Dream: { blur: 3, exposure: 0.35, saturation: 15, contrast: -10 },
}

/** The selected layer or clip, with a way to change its adjustments. */
export function useFx() {
  const mode = useStore((s) => s.mode)
  const layerId = useStore((s) => s.layerId)
  const clipId = useStore((s) => s.clipId)
  const layer = usePhoto().layers.find((l) => l.id === layerId)
  const clip = useSeq().clips.find((c) => c.id === clipId)
  const target = mode === 'photo' ? layer : clip?.kind === 'audio' ? undefined : clip
  const apply = (fx: Fx, label: string, key?: string) =>
    mode === 'photo' ? patchLayer(target!.id, { fx }, label, key) : patchClip(target!.id, { fx }, label, key)
  return { mode, target, apply }
}

export function Looks() {
  const { target, apply } = useFx()
  if (!target) return null
  return (
    <div className="mb-1 grid grid-cols-3 gap-1 pointer-coarse:gap-2">
      {Object.entries({ Original: {}, ...LOOKS }).map(([name, look]) => {
        const fx = { ...NEUTRAL_FX, ...look }
        const on = Object.entries(fx).every(([k, v]) => target.fx[k as keyof Fx] === v)
        return <button type="button" key={name} aria-pressed={on} className="btn px-1 aria-pressed:bg-accent aria-pressed:text-black pointer-coarse:h-12" onClick={() => apply(fx, `Look: ${name}`)}>{tr(name)}</button>
      })}
    </div>
  )
}

export function FxSliders() {
  const { target, apply } = useFx()
  if (!target) return null
  return FIELDS.map(([k, label, min, max, step]) => (
    <Slider key={k} label={label} value={target.fx[k]} min={min} max={max} step={step} onChange={(v) => apply({ ...target.fx, [k]: v }, label, `fx:${k}`)} />
  ))
}

export function EffectsPanel() {
  const { mode, target, apply } = useFx()
  return (
    <Panel id="effects" title="Effects" actions={target && <Icon icon={RotateCcw} size={13} label="Reset effects" onClick={() => apply(NEUTRAL_FX, 'Reset effects')} />}>
      {target ? <><Looks /><FxSliders /></> : <Hint>{mode === 'photo' ? 'Select a layer to adjust it. An adjustment layer affects everything beneath it.' : 'Select a video or image clip to grade it.'}</Hint>}
    </Panel>
  )
}

export function HistoryPanel() {
  const history = useStore((s) => s.history)
  const idx = useStore((s) => s.idx)
  return (
    <Panel id="history" title="History">
      <ol className="flex max-h-44 flex-col overflow-y-auto">
        {history.map((h, i) => (
          <li key={i}>
            <button type="button" aria-current={i === idx} onClick={() => jump(i)} className={`w-full rounded px-2 py-1 text-left hover:bg-hover ${i === idx ? 'bg-raised text-accent' : i > idx ? 'text-dim line-through opacity-60' : ''}`}>
              {tr(h.label)}
            </button>
          </li>
        )).reverse()}
      </ol>
    </Panel>
  )
}
