import { ArrowDown, ArrowUp, Brush, Circle, CopyPlus, Eye, EyeOff, Image, Lock, LockOpen, SlidersHorizontal, SquarePlus, Square, Trash2, Type } from 'lucide-react'
import { patchLayer, set, usePhoto, useStore } from '../lib/store.ts'
import type { Layer } from '../lib/types.ts'
import { Hint, Icon, Panel, Slider } from '../ui/controls.tsx'
import { addAdjustment, addPaintLayer, deleteLayer, duplicateLayer, moveLayer } from './actions.ts'

const BLENDS: [GlobalCompositeOperation, string][] = [
  ['source-over', 'Normal'], ['darken', 'Darken'], ['multiply', 'Multiply'], ['color-burn', 'Color burn'],
  ['lighten', 'Lighten'], ['screen', 'Screen'], ['color-dodge', 'Color dodge'], ['lighter', 'Linear dodge (Add)'],
  ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['hard-light', 'Hard light'], ['difference', 'Difference'],
  ['exclusion', 'Exclusion'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['color', 'Color'], ['luminosity', 'Luminosity'],
]
const iconOf = (l: Layer) =>
  l.type === 'text' ? Type : l.type === 'adjustment' ? SlidersHorizontal : l.type === 'shape' ? (l.shape === 'rect' ? Square : Circle) : l.name.startsWith('Paint') ? Brush : Image

export function LayersPanel() {
  const { layers } = usePhoto()
  const layerId = useStore((s) => s.layerId)
  const sel = layers.find((l) => l.id === layerId)
  const at = sel ? layers.indexOf(sel) : -1
  return (
    <Panel id="layers" title="Layers" grow actions={
      <>
        <Icon icon={SquarePlus} label="New paint layer" onClick={addPaintLayer} />
        <Icon icon={SlidersHorizontal} label="New adjustment layer" onClick={addAdjustment} />
      </>
    }>
      {!layers.length && <Hint>No layers yet. Place an image, or pick a tool and draw.</Hint>}
      {sel && (
        <>
          <select aria-label="Blend mode" className="field" value={sel.blend} onChange={(e) => patchLayer(sel.id, { blend: e.target.value as GlobalCompositeOperation }, 'Blend mode')}>
            {BLENDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
          <Slider label="Opacity" min={0} max={100} reset={100} value={Math.round(sel.opacity * 100)} onChange={(v) => patchLayer(sel.id, { opacity: v / 100 }, 'Layer opacity', 'opacity')} />
        </>
      )}
      <ul className="-mx-1.5 min-h-20 flex-1 overflow-y-auto">
        {layers.map((l, i) => {
          const I = iconOf(l)
          return (
            <li
              key={l.id} draggable
              onDragStart={(e) => e.dataTransfer.setData('application/x-layer', l.id)}
              onDragOver={(e) => e.dataTransfer.types.includes('application/x-layer') && e.preventDefault()}
              onDrop={(e) => { const id = e.dataTransfer.getData('application/x-layer'); if (id) moveLayer(id, i) }}
              className={`flex items-center rounded ${l.id === layerId ? 'bg-raised' : 'hover:bg-hover/50'}`}
            >
              <Icon size={13} icon={l.visible ? Eye : EyeOff} label={`${l.visible ? 'Hide' : 'Show'} ${l.name}`} onClick={() => patchLayer(l.id, { visible: !l.visible }, l.visible ? 'Hide layer' : 'Show layer')} />
              <button type="button" aria-pressed={l.id === layerId} onClick={() => set({ layerId: l.id })} className={`flex h-8 min-w-0 flex-1 items-center gap-2 text-left ${l.visible ? '' : 'opacity-50'} ${l.id === layerId ? 'text-accent' : ''}`}>
                <I size={13} className="shrink-0" />
                <span className="truncate">{l.type === 'text' ? l.text || 'Text' : l.name}</span>
              </button>
              <Icon size={12} icon={l.locked ? Lock : LockOpen} pressed={l.locked} label={`${l.locked ? 'Unlock' : 'Lock'} ${l.name}`} onClick={() => patchLayer(l.id, { locked: !l.locked }, l.locked ? 'Unlock layer' : 'Lock layer')} />
            </li>
          )
        }).reverse()}
      </ul>
      {sel && (
        <div className="flex justify-end">
          <Icon icon={ArrowUp} label="Move layer up (Ctrl+])" disabled={at === layers.length - 1} onClick={() => moveLayer(sel.id, at + 1)} />
          <Icon icon={ArrowDown} label="Move layer down (Ctrl+[)" disabled={at === 0} onClick={() => moveLayer(sel.id, at - 1)} />
          <Icon icon={CopyPlus} label="Duplicate, or copy selection to a new layer (Ctrl+J)" onClick={duplicateLayer} />
          <Icon icon={Trash2} label="Delete layer (Delete)" onClick={deleteLayer} />
        </div>
      )}
    </Panel>
  )
}
