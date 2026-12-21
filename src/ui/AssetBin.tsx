import { AudioLines, Loader, Plus, Trash2, Upload } from 'lucide-react'
import { useRef } from 'react'
import { deleteAsset, importFiles } from '../lib/assets.ts'
import { get, useStore } from '../lib/store.ts'
import type { Asset } from '../lib/types.ts'
import { addImage } from '../photo/actions.ts'
import { addClip } from '../video/actions.ts'
import { Hint, Icon, Panel } from './controls.tsx'
import { setSheet, usePhone } from './device.ts'

export const ASSET_MIME = 'application/x-asset-id'
const place = (a: Asset) => (get().mode === 'photo' ? addImage(a) : addClip(a))
const length = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function AssetBin() {
  const assets = useStore((s) => s.assets)
  const busy = useStore((s) => s.busy)
  const phone = usePhone()
  const input = useRef<HTMLInputElement>(null)
  const browse = () => input.current!.click()
  return (
    <Panel id="assets" title="Project assets" grow actions={<Icon icon={Plus} label="Import media" onClick={browse} />}>
      <input ref={input} type="file" multiple hidden accept="image/*,video/*,audio/*,.mkv" onChange={(e) => { importFiles(e.target.files!); e.target.value = '' }} />
      {!assets.length && !busy && (
        <button type="button" onClick={browse} className="flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-dashed border-edge p-4 text-center text-dim hover:border-accent hover:text-ink">
          <Upload size={20} />
          {phone ? 'Choose photos, videos or audio' : 'Drop images, video or audio here, or click to browse'}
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
      {busy > 0 && <p role="status" className="flex items-center gap-2 text-dim"><Loader size={13} className="animate-spin" />Importing…</p>}
      <Hint>{assets.length > 0 && (phone ? 'Tap to use. ' : 'Double-click or drag to use. ')}Your files stay on this device.</Hint>
    </Panel>
  )
}
