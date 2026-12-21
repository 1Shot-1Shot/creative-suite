import { Clapperboard, ImagePlus, Loader, Play } from 'lucide-react'
import { newProject } from '../lib/persist.ts'
import { doc, editPhoto, editSeq, get, set, usePhoto, useSeq, useStore } from '../lib/store.ts'
import { addImage } from '../photo/actions.ts'
import { addAudio, insertMain } from '../video/actions.ts'
import { hebrew, switchLanguage, textDir, tr } from './i18n.ts'
import { ANY, pickFiles } from './pick.ts'
import { importFiles } from '../lib/assets.ts'

async function startVideo() {
  const files = await pickFiles(ANY)
  if (!files.length) return
  if (doc().seq.clips.length && !confirm(tr('Replace the current video? You can still undo it.'))) return
  const assets = await importFiles(files)
  if (!assets.length) return
  if (doc().seq.clips.length) editSeq('New video', (s) => ({ ...s, clips: [] }))
  set({ mode: 'video', home: false, time: 0, clipId: null })
  insertMain(assets)
  addAudio(assets)
  set({ clipId: null })
}

async function startPhoto() {
  const files = await pickFiles('image/*', false)
  if (!files.length) return
  if (doc().photo.layers.length && !confirm(tr('Replace the current photo? You can still undo it.'))) return
  const [asset] = await importFiles(files)
  if (!asset) return
  if (doc().photo.layers.length) editPhoto('New project', (p) => ({ ...p, layers: [], selection: null }))
  set({ mode: 'photo', home: false, tool: 'move' })
  addImage(asset)
}

export function Home() {
  const clips = useSeq().clips
  const layers = usePhoto().layers.length
  const assets = useStore((s) => s.assets)
  const busy = useStore((s) => s.busy)
  const cover = assets.find((a) => clips.some((c) => c.assetId === a.id) && a.thumb)?.thumb
  const cards = [
    { title: 'New video', sub: 'Pick videos and photos from your device', icon: Clapperboard, go: startVideo, main: true },
    { title: 'Edit a photo', sub: 'Crop, filters, text and drawing', icon: ImagePlus, go: startPhoto, main: false },
  ]
  const resume = (mode: 'video' | 'photo') => set({ mode, home: false })
  return (
    <main dir={textDir} className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full max-w-2xl flex-col gap-4 p-5 pb-8 text-[15px] select-none">
        <header className="flex items-center justify-between pt-2 pb-3">
          <h1 className="text-2xl font-bold">Creative Suite<span className="block text-sm font-normal text-dim">{tr('Photo and video editor')}</span></h1>
          <button type="button" className="btn" onClick={switchLanguage}>{hebrew ? 'English' : 'עברית'}</button>
        </header>
        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map(({ title, sub, icon: I, go, main }) => (
            <button type="button" key={title} disabled={busy > 0} onClick={go} className={`flex min-h-40 flex-col justify-between rounded-2xl p-5 text-start transition-transform active:scale-[0.98] disabled:opacity-50 ${main ? 'bg-accent text-black' : 'bg-raised hover:bg-hover'}`}>
              <I size={36} strokeWidth={1.75} />
              <span><span className="block text-xl font-bold">{tr(title)}</span><span className={main ? 'text-black/75' : 'text-dim'}>{tr(sub)}</span></span>
            </button>
          ))}
        </div>
        {busy > 0 && <p role="status" className="flex items-center gap-2"><Loader size={18} className="animate-spin text-accent" />{tr('Importing…')} ({busy} {tr('left')})</p>}
        {(clips.length > 0 || layers > 0) && !busy && (
          <div className="grid gap-3 sm:grid-cols-2">
            {clips.length > 0 && <Resume label="Continue video" cover={cover} onClick={() => resume('video')} />}
            {layers > 0 && <Resume label="Continue photo" onClick={() => resume('photo')} />}
          </div>
        )}
        <footer className="mt-auto pt-6 text-sm text-dim">
          <p>{tr('Free. Everything stays on your device; nothing is uploaded.')}</p>
          {(assets.length > 0 || get().history.length > 1) && <button type="button" className="mt-2 py-2 underline underline-offset-4 hover:text-ink" onClick={newProject}>{tr('Delete everything and start over')}</button>}
        </footer>
      </div>
    </main>
  )
}

function Resume({ label, cover, onClick }: { label: string; cover?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-xl bg-panel p-3 text-start hover:bg-raised">
      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-raised">{cover ? <img src={cover} alt="" className="size-full object-cover" /> : <Play size={20} />}</span>
      <span className="font-semibold">{tr(label)}</span>
    </button>
  )
}
