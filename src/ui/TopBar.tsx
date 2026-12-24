import { Clapperboard, Download, House, Image, Keyboard, PanelsTopLeft, Redo2, Undo2 } from 'lucide-react'
import { redo, set, undo, usePhoto, useSeq, useStore, type PanelId } from '../lib/store.ts'
import { stopRecording } from '../video/record.ts'
import { Icon } from './controls.tsx'
import { setSheet, usePhone } from './device.ts'
import { tr } from './i18n.ts'
import { togglePref, usePrefs } from './prefs.ts'

const PANELS: [PanelId, string][] = [
  ['assets', 'Project assets'], ['properties', 'Properties'], ['layers', 'Layers (photo)'],
  ['mixer', 'Audio mixer (video)'], ['effects', 'Effects'], ['history', 'History'],
]

export function TopBar() {
  const mode = useStore((s) => s.mode)
  const canUndo = useStore((s) => s.idx > 0)
  const canRedo = useStore((s) => s.idx < s.history.length - 1)
  const phone = usePhone()
  const saved = useStore((s) => s.saved)
  const hidden = usePrefs((s) => s.hidden)
  const empty = [usePhoto().layers.length, useSeq().clips.length][mode === 'photo' ? 0 : 1] === 0
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b border-line bg-panel px-2 pointer-coarse:h-13 md:gap-2 md:px-3">
      <Icon icon={House} size={18} label="Home" onClick={() => { stopRecording(); setSheet(null); set({ home: true, clipId: null }) }} />
      <h1 className="hidden text-sm font-semibold tracking-tight md:block">Creative Suite</h1>
      <div className="mr-auto flex rounded-md md:mx-auto bg-base p-0.5" role="group" aria-label="Workspace">
        {([['photo', 'Photo Studio', Image], ['video', 'Video Timeline', Clapperboard]] as const).map(([m, label, I]) => (
          <button type="button" key={m} aria-pressed={mode === m} onClick={() => { setSheet(null); set({ mode: m }) }} className={`flex h-7 items-center gap-1.5 rounded px-2 pointer-coarse:h-9 md:px-3 ${mode === m ? 'bg-raised font-semibold text-accent' : 'text-dim hover:text-ink'}`}>
            {!phone && <I size={14} />}{tr(phone ? label.split(' ')[0] : label)}
          </button>
        ))}
      </div>
      <span className={saved === 'off' ? 'text-amber-300' : 'hidden text-dim md:block'} title="The project is saved in this browser, on this computer">
        {tr({ saved: 'Saved', saving: 'Saving…', off: 'Not saved' }[saved])}
      </span>
      <Icon icon={Undo2} label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo} />
      <Icon icon={Redo2} label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo} />
      {!phone && <Icon icon={Keyboard} label="Keyboard shortcuts (?)" onClick={() => set({ help: true })} />}
      {!phone && <Icon icon={PanelsTopLeft} label="Panels" popoverTarget="panels-menu" />}
      <div id="panels-menu" popover="auto" className="fixed inset-auto top-11 right-3 rounded-md border border-edge bg-raised p-2 text-ink shadow-xl">
        {PANELS.map(([id, label]) => (
          <label key={id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 hover:bg-hover">
            <input type="checkbox" checked={!hidden[id]} onChange={() => togglePref('hidden', id)} className="accent-(--accent)" />{tr(label)}
          </label>
        ))}
      </div>
      <button type="button" className="btn btn-primary" disabled={empty} aria-label={tr('Export')} onClick={() => set({ exporting: true })}><Download size={phone ? 18 : 14} />{!phone && tr('Export')}</button>
    </header>
  )
}
