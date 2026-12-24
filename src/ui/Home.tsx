import { Clapperboard, ImagePlus, Loader, Pencil, Play, Trash2 } from 'lucide-react'
import { importFiles } from '../lib/assets.ts'
import { createProject, deleteProject, openProject, renameProject, useProjects, type Project } from '../lib/persist.ts'
import { get, set, useStore } from '../lib/store.ts'
import type { Mode } from '../lib/types.ts'
import { addImage } from '../photo/actions.ts'
import { addAudio, insertMain } from '../video/actions.ts'
import { Icon } from './controls.tsx'
import { hebrew, switchLanguage, textDir, tr } from './i18n.ts'
import { ANY, pickFiles } from './pick.ts'

/** Opens a new project with these files in it. Earlier projects stay in the list. */
async function start(mode: Mode, files: File[]) {
  if (!files.length || get().busy || !(await createProject())) return
  const assets = await importFiles(files)
  if (!assets.length) return
  set({ mode, home: false, tool: 'move' })
  if (mode === 'photo') return assets.forEach((a) => addImage(a))
  insertMain(assets)
  addAudio(assets)
  set({ clipId: null, time: 0 })
}
/** Files dropped on the home screen: a single picture is for editing, anything else becomes a video. */
export const startWith = (files: File[]) =>
  start(files.length === 1 && files[0].type.startsWith('image/') ? 'photo' : 'video', files)

const title = (p: Project) => p.name || tr(p.mode === 'video' ? 'Video' : 'Photo')
const when = new Intl.DateTimeFormat(hebrew ? 'he' : 'en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function Home() {
  const projects = useProjects((s) => s.list)
  const open = useProjects((s) => s.open)
  const busy = useStore((s) => s.busy)
  const unsaved = useStore((s) => s.assets.length > 0) && !open // a second tab has work but no saved project
  const cards = [
    { title: 'New video', sub: 'Pick videos and photos from your device', icon: Clapperboard, go: async () => start('video', await pickFiles(ANY)), main: true },
    { title: 'Edit a photo', sub: 'Crop, filters, text and drawing', icon: ImagePlus, go: async () => start('photo', await pickFiles('image/*', false)), main: false },
  ]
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
        {unsaved && <button type="button" className="btn h-12" onClick={() => set({ home: false })}>{tr('Back to editing')}</button>}
        {projects.length > 0 && (
          <section aria-label={tr('My projects')}>
            <h2 className="mt-3 mb-2 text-lg font-semibold">{tr('My projects')}</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {projects.map((p) => (
                <li key={p.id} className="flex items-center rounded-xl bg-panel pe-2 hover:bg-raised">
                  <button type="button" disabled={busy > 0} onClick={async () => { if (await openProject(p.id)) set({ home: false }) }} className="flex min-w-0 flex-1 items-center gap-3 p-3 text-start disabled:opacity-50">
                    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-raised">{p.cover ? <img src={p.cover} alt="" className="size-full object-cover" /> : <Play size={20} />}</span>
                    <span className="min-w-0"><span dir="auto" className="block truncate font-semibold">{title(p)}</span><span className="block text-sm text-dim">{when.format(p.at)}</span></span>
                  </button>
                  <Icon icon={Pencil} label="Rename" disabled={busy > 0} onClick={() => { const name = prompt(tr('Project name'), title(p)); if (name?.trim()) renameProject(p.id, name.trim()) }} />
                  <Icon icon={Trash2} label="Delete" disabled={busy > 0} onClick={() => { if (confirm(`${tr('Delete this project and its media from this device? This cannot be undone.')}\n\n${title(p)}, ${when.format(p.at)}`)) deleteProject(p.id) }} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <footer className="mt-auto pt-6 text-sm text-dim">{tr('Free. Everything stays on your device; nothing is uploaded.')}</footer>
      </div>
    </main>
  )
}
