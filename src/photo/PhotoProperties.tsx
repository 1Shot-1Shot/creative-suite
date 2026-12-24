import { AlignCenter, AlignLeft, AlignRight, FlipHorizontal2, FlipVertical2, Italic } from 'lucide-react'
import { editPhoto, patchLayer, usePhoto, useStore } from '../lib/store.ts'
import type { Layer, ShapeLayer, TextLayer } from '../lib/types.ts'
import { tr } from '../ui/i18n.ts'
import { Hint, Icon, NumberField, Panel, Row, Slider } from '../ui/controls.tsx'

// Fonts already on the user's machine: nothing to license or download
const FONTS = ['Arial', 'Segoe UI', 'Helvetica Neue', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Palatino Linotype', 'Courier New', 'Consolas', 'Impact', 'Comic Sans MS', 'David', 'Gisha', 'Miriam']
const WEIGHTS = [[300, 'Light'], [400, 'Regular'], [600, 'Semibold'], [700, 'Bold'], [900, 'Black']] as const

export function PhotoProperties() {
  const { layers, w, h } = usePhoto()
  const layerId = useStore((s) => s.layerId)
  const l = layers.find((x) => x.id === layerId)
  const resize = (patch: { w?: number; h?: number }) => editPhoto('Canvas size', (p) => ({ ...p, ...patch }))
  return (
    <Panel id="properties" title="Properties">
      {!l ? (
        <>
          <Row label="Canvas">
            <NumberField label="Canvas width" value={w} min={1} max={8192} onChange={(v) => resize({ w: Math.round(v) })} /> ×
            <NumberField label="Canvas height" value={h} min={1} max={8192} onChange={(v) => resize({ h: Math.round(v) })} /> px
          </Row>
          <Hint>Select a layer to edit its properties.</Hint>
        </>
      ) : l.locked ? <Hint>This layer is locked. Unlock it to edit.</Hint> : <LayerFields l={l} />}
    </Panel>
  )
}

function LayerFields({ l }: { l: Layer }) {
  const p = (patch: Partial<Layer>, label: string, key?: string) => patchLayer(l.id, patch, label, key)
  if (l.type === 'adjustment') return <Hint>Affects every layer beneath it. Set the amounts under Effects.</Hint>
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="w-19 shrink-0 text-dim">{tr('Position')}</span>
        <NumberField label="X" value={l.x} onChange={(x) => p({ x }, 'Move')} />
        <NumberField label="Y" value={l.y} onChange={(y) => p({ y }, 'Move')} />
      </div>
      <div className="flex items-center gap-2">
        <span className="w-19 shrink-0 text-dim">{tr('Scale %')}</span>
        <NumberField label="Scale X" value={l.scaleX * 100} onChange={(v) => v && p({ scaleX: v / 100 }, 'Scale')} />
        <NumberField label="Scale Y" value={l.scaleY * 100} onChange={(v) => v && p({ scaleY: v / 100 }, 'Scale')} />
        <Icon icon={FlipHorizontal2} label="Flip horizontal" onClick={() => p({ scaleX: -l.scaleX }, 'Flip')} />
        <Icon icon={FlipVertical2} label="Flip vertical" onClick={() => p({ scaleY: -l.scaleY }, 'Flip')} />
      </div>
      <Slider label="Rotation" min={-180} max={180} value={l.rotation} onChange={(rotation) => p({ rotation }, 'Rotate', 'rotation')} />
      {l.type === 'text' && <TextFields l={l} p={p} />}
      {l.type === 'shape' && <ShapeFields l={l} p={p} />}
    </>
  )
}

const PLAIN: Partial<TextLayer> = { color: '#ffffff', outline: undefined, box: undefined, shadow: false }
/** One-tap looks for a text; the sizes that need it scale with the letters. */
const STYLES: [string, (size: number) => Partial<TextLayer>][] = [
  ['Plain', () => PLAIN],
  ['Outline', () => ({ ...PLAIN, outline: '#000000', outlineWidth: 9 })],
  ['Yellow', () => ({ ...PLAIN, color: '#ffe14d', outline: '#000000', outlineWidth: 9 })],
  ['Dark box', () => ({ ...PLAIN, box: '#000000' })],
  ['Light box', () => ({ ...PLAIN, color: '#111111', box: '#ffffff' })],
  ['Red box', () => ({ ...PLAIN, box: '#e11d48' })],
  ['Neon', (s) => ({ ...PLAIN, shadow: true, shadowColor: '#ff2bd6', shadowBlur: Math.round(s * 0.35), shadowX: 0, shadowY: 0, outline: '#ff2bd6', outlineWidth: 2 })],
  ['Shadow', (s) => ({ ...PLAIN, shadow: true, shadowColor: '#000000', shadowBlur: Math.round(s * 0.1), shadowX: Math.round(s * 0.05), shadowY: Math.round(s * 0.05) })],
]

export function TextFields({ l, p }: { l: TextLayer; p: (patch: Partial<TextLayer>, label: string, key?: string) => void }) {
  return (
    <>
      <textarea id="text-content" aria-label="Text" dir="auto" rows={3} className="field mt-1 resize-y py-1" value={l.text} onChange={(e) => p({ text: e.target.value }, 'Edit text', 'text')} />
      <div className="grid grid-cols-4 gap-1.5">
        {STYLES.map(([name, make]) => {
          const s = make(24)
          return (
            <button type="button" key={name} onClick={() => p(make(l.size), 'Text style')} className="rounded-lg bg-raised p-1.5 text-center text-[11px] hover:bg-hover">
              <span className="mx-auto mb-1 block w-fit rounded px-1.5 text-lg leading-7 font-bold" style={{ color: s.color, background: s.box, WebkitTextStroke: s.outline && `${(s.outlineWidth! / 50) * 24}px ${s.outline}`, paintOrder: 'stroke fill', textShadow: s.shadow ? `${s.shadowX}px ${s.shadowY}px ${s.shadowBlur}px ${s.shadowColor}` : undefined }}>Aa</span>
              {tr(name)}
            </button>
          )
        })}
      </div>
      <Row label="Font">
        <select className="field flex-1" value={l.font} onChange={(e) => p({ font: e.target.value }, 'Font')}>
          {FONTS.map((f) => { const v = f === 'Arial' ? 'Arial, sans-serif' : `"${f}", Arial, sans-serif`; return <option key={f} value={v} style={{ fontFamily: f }}>{f}</option> })}
        </select>
      </Row>
      <div className="flex items-center gap-1">
        <select aria-label="Font weight" className="field mr-auto" value={l.weight} onChange={(e) => p({ weight: +e.target.value }, 'Font weight')}>
          {WEIGHTS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
        <Icon icon={Italic} label="Italic" pressed={l.italic} onClick={() => p({ italic: !l.italic }, 'Italic')} />
        {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([a, I]) => (
          <Icon key={a} icon={I} label={`Align ${a}`} pressed={l.align === a} onClick={() => p({ align: a }, 'Align text')} />
        ))}
        <input type="color" aria-label="Text color" value={l.color} onChange={(e) => p({ color: e.target.value }, 'Text color', 'color')} />
      </div>
      <Slider label="Size" min={4} max={600} reset={80} value={l.size} onChange={(size) => p({ size }, 'Text size', 'size')} />
      <Slider label="Letter space" min={-20} max={100} value={l.spacing} onChange={(spacing) => p({ spacing }, 'Letter spacing', 'spacing')} />
      <Slider label="Line height" min={0.6} max={3} step={0.05} reset={1.2} value={l.lineHeight} onChange={(lineHeight) => p({ lineHeight }, 'Line height', 'lh')} />
      <Row label="Outline">
        <input type="checkbox" className="accent-(--accent)" checked={!!l.outline} onChange={(e) => p({ outline: e.target.checked ? '#000000' : undefined }, 'Text outline')} />
        {l.outline && <input type="color" aria-label="Outline color" value={l.outline} onChange={(e) => p({ outline: e.target.value }, 'Text outline', 'ol')} />}
      </Row>
      {l.outline && <Slider label="Outline width" min={1} max={30} reset={8} value={l.outlineWidth ?? 8} onChange={(outlineWidth) => p({ outlineWidth }, 'Text outline', 'olw')} />}
      <Row label="Background">
        <input type="checkbox" className="accent-(--accent)" checked={!!l.box} onChange={(e) => p({ box: e.target.checked ? '#000000' : undefined }, 'Text background')} />
        {l.box && <input type="color" aria-label="Background color" value={l.box} onChange={(e) => p({ box: e.target.value }, 'Text background', 'box')} />}
      </Row>
      <Row label="Drop shadow">
        <input type="checkbox" className="accent-(--accent)" checked={l.shadow} onChange={(e) => p({ shadow: e.target.checked }, 'Drop shadow')} />
        {l.shadow && <input type="color" aria-label="Shadow color" value={l.shadowColor} onChange={(e) => p({ shadowColor: e.target.value }, 'Shadow color', 'sc')} />}
      </Row>
      {l.shadow && (
        <>
          <Slider label="Softness" min={0} max={100} reset={12} value={l.shadowBlur} onChange={(shadowBlur) => p({ shadowBlur }, 'Shadow softness', 'sb')} />
          <Slider label="Offset X" min={-100} max={100} reset={4} value={l.shadowX} onChange={(shadowX) => p({ shadowX }, 'Shadow offset', 'sx')} />
          <Slider label="Offset Y" min={-100} max={100} reset={4} value={l.shadowY} onChange={(shadowY) => p({ shadowY }, 'Shadow offset', 'sy')} />
        </>
      )}
    </>
  )
}

function ShapeFields({ l, p }: { l: ShapeLayer; p: (patch: Partial<ShapeLayer>, label: string, key?: string) => void }) {
  return (
    <>
      <Row label="Fill"><input type="color" value={l.fill} onChange={(e) => p({ fill: e.target.value }, 'Fill color', 'fill')} /></Row>
      <Row label="Outline"><input type="color" value={l.stroke} onChange={(e) => p({ stroke: e.target.value }, 'Outline color', 'stroke')} /></Row>
      <Slider label="Outline width" min={0} max={100} value={l.strokeWidth} onChange={(strokeWidth) => p({ strokeWidth }, 'Outline width', 'sw')} />
      {l.shape === 'rect' && <Slider label="Corners" min={0} max={300} value={l.radius} onChange={(radius) => p({ radius }, 'Corner radius', 'radius')} />}
    </>
  )
}
