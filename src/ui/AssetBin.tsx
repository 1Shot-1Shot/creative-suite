import { AudioLines, Loader, Plus, Trash2, Upload } from 'lucide-react'
import { deleteAsset } from '../lib/assets.ts'
import { get, useStore } from '../lib/store.ts'
import type { Asset } from '../lib/types.ts'
import { addImage } from '../photo/actions.ts'
import { addClip } from '../video/actions.ts'
import { Panel } from './controls.tsx'
import { setSheet, usePhone } from './device.ts'
import { textDir, tr } from './i18n.ts'
import { ANY, pickMedia } from './pick.ts'

export const ASSET_MIME = 'application/x-asset-id'
const place = (a: Asset) => (get().mode === 'photo' ? addImage(a) : addClip(a))
const length = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function AssetBin() {
  const assets = useStore((s) => s.assets)
  const busy = useStore((s) => s.busy)
  const phone = usePhone()
  const browse = () => { pickMedia(ANY) }
  return (
    <Panel id="assets" title="Project assets" grow>
      {(assets.length > 0 || phone) && <button type="button" className="btn btn-primary shrink-0 pointer-coarse:h-12" onClick={browse}><Plus size={16} />{tr('Import')}</button>}
      {!assets.length && !busy && !phone && (
        <button type="button" onClick={browse} className="flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-edge p-4 text-center text-dim hover:border-accent hover:text-ink">
          <Upload size={20} />
          {tr(phone ? 'Choose photos, videos or audio' : 'Drop images, video or audio here, or click to browse')}
        </button>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(84px,1fr))] gap-2">
        {assets.map((a) => (
          <li key={a.id} className="group relative">
            <button
              type="button" draggable className="w-full text-left" title={`${a.name}\n${phone ? 'Tap' : 'Double-click or drag'} to use`}
              onClick={() => { if (phone) { place(a); setSheet(null) } }}
              onDragStart={(e) => e.dataTransfer.setData(ASSET_MIME, a.id)}
              onDoubleClick={() => { if (!phone) place(a) }}
              onKeyDown={(e) => { if (!phone && e.key === 'Enter') place(a) }}
            >
              <span className="grid h-14 place-items-center overflow-hidden rounded bg-base group-hover:ring-1 group-hover:ring-accent">
                {a.thumb ? <img src={a.thumb} alt="" draggable={false} className="max-h-14" /> : <AudioLines className="text-emerald-400" />}
              </span>
              <span className="mt-1 block truncate">{a.name}</span>
              <span className="block text-[11px] text-dim">{a.kind === 'image' ? `${a.w} × ${a.h}` : length(a.duration)}</span>
            </button>
            <button type="button" aria-label={`Delete ${a.name}`} title="Delete" onClick={() => deleteAsset(a.id)} className="absolute top-1 right-1 rounded bg-black/70 p-1 opacity-0 group-hover:opacity-100 pointer-coarse:p-2 pointer-coarse:opacity-100 focus-visible:opacity-100 hover:text-red-400">
              <Trash2 size={12} />
            </button>
          </li>
        ))}
      </ul>
      {busy > 0 && <p role="status" className="flex items-center gap-2 text-dim"><Loader size={13} className="animate-spin" />{tr('Importing…')}</p>}
      <p dir={textDir} className="text-dim">{assets.length > 0 && tr(phone ? 'Tap to use.' : 'Double-click or drag to use.')} {tr('Your files stay on this device.')}</p>
    </Panel>
  )
}
