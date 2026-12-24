import { CopyCheck, RotateCcw, WandSparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { autoFx } from '../lib/autofx.ts'
import { applyFx } from '../lib/fx.ts'
import { jump, NEUTRAL_FX, patchClip, patchLayer, usePhoto, useSeq, useStore } from '../lib/store.ts'
import type { Clip, Fx, Layer } from '../lib/types.ts'
import { getRaster } from '../photo/rasters.ts'
import { titleCanvas } from '../photo/render.ts'
import { applyToAll } from '../video/actions.ts'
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
  Crisp: { contrast: 14, sharpen: 45, saturation: 8 },
  Soft: { contrast: -12, exposure: 0.2, saturation: -8 },
  Night: { exposure: -0.5, contrast: 20, saturation: -30, vignette: 50 },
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

const SMALL = 120
type Small = { canvas: HTMLCanvasElement; k: number } // k: how much smaller than the original

/** A thumbnail of the layer or clip without its effects, to show each look on the user's own picture. */
function useSmall(target?: Layer | Clip): Small | null {
  const [small, setSmall] = useState<Small | null>(null)
  const asset = useStore((s) => (target && 'assetId' in target ? s.assets.find((a) => a.id === target.assetId) : undefined))
  const text = target && 'text' in target && typeof target.text === 'object' ? target.text : undefined
  const raster = target && 'raster' in target ? target.raster : undefined
  useEffect(() => {
    let live = true
    const make = (src: CanvasImageSource, w: number, h: number, full = Math.max(w, h)) => {
      const k = Math.min(1, SMALL / Math.max(w, h))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(w * k))
      canvas.height = Math.max(1, Math.round(h * k))
      canvas.getContext('2d')!.drawImage(src, 0, 0, canvas.width, canvas.height)
      setSmall({ canvas, k: Math.max(canvas.width, canvas.height) / full })
    }
    setSmall(null)
    const r = raster && getRaster(raster)
    if (r) make(r, r.width, r.height)
    else if (text) { const c = titleCanvas(text); make(c, c.width, c.height) }
    else if (asset?.thumb) {
      const img = new Image()
      img.onload = () => { if (live) make(img, img.width, img.height, Math.max(asset.w, asset.h)) }
      img.src = asset.thumb
    }
    return () => { live = false }
  }, [raster, text, asset])
  return small
}

function LookPicture({ small, fx }: { small: Small; fx: Fx }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const { width: w, height: h } = small.canvas
    const c = ref.current!
    c.width = w
    c.height = h
    try { c.getContext('2d')!.drawImage(applyFx(small.canvas, w, h, { ...fx, blur: fx.blur * small.k }), 0, 0) } catch { /* no WebGL2: the name is still there */ }
  }, [small, fx])
  return <canvas ref={ref} className="h-14 w-full object-cover" />
}
const LOOK_FX = Object.entries({ Original: {}, ...LOOKS }).map(([name, look]) => [name, { ...NEUTRAL_FX, ...look }] as const)

export function Looks() {
  const { target, apply } = useFx()
  const small = useSmall(target)
  if (!target) return null
  const auto = () => {
    const { width, height } = small!.canvas
    apply({ ...target.fx, ...autoFx(small!.canvas.getContext('2d')!.getImageData(0, 0, width, height).data) }, 'Auto enhance')
  }
  return (
    <>
    {small && !('text' in target && target.text) && <button type="button" className="btn pointer-coarse:h-12" onClick={auto}><WandSparkles size={15} />{tr('Auto enhance')}</button>}
    <div className="mb-1 grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5 pointer-coarse:gap-2">
      {LOOK_FX.map(([name, fx]) => {
        const on = Object.entries(fx).every(([k, v]) => target.fx[k as keyof Fx] === v)
        return <button type="button" key={name} aria-pressed={on} className="overflow-hidden rounded-lg bg-raised text-center hover:bg-hover aria-pressed:bg-accent aria-pressed:text-black" onClick={() => apply(fx, `Look: ${name}`)}>{small && <LookPicture small={small} fx={fx} />}<span className="block py-1.5">{tr(name)}</span></button>
      })}
    </div>
    </>
  )
}

/** Copies the selected main clip's effects or transition to all the others. */
export function ApplyToAll({ what }: { what: 'fx' | 'transition' }) {
  const clipId = useStore((s) => s.clipId)
  const main = useSeq().clips.filter((c) => c.track === 'V1')
  if (useStore((s) => s.mode) !== 'video' || main.length < 2 || !main.some((c) => c.id === clipId)) return null
  return <button type="button" className="btn pointer-coarse:h-12" onClick={() => applyToAll(what)}><CopyCheck size={15} />{tr('Apply to all clips')}</button>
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
      {target ? <><Looks /><FxSliders /><ApplyToAll what="fx" /></> : <Hint>{mode === 'photo' ? 'Select a layer to adjust it. An adjustment layer affects everything beneath it.' : 'Select a video or image clip to grade it.'}</Hint>}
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
