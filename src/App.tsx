import { AudioLines, FolderOpen, History, Layers, SlidersHorizontal, Sparkles, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { importFiles } from './lib/assets.ts'
import { hasUnsaved } from './lib/persist.ts'
import { endGesture, useStore, type PanelId } from './lib/store.ts'
import { ExportPhoto } from './photo/ExportPhoto.tsx'
import { LayersPanel } from './photo/LayersPanel.tsx'
import { PhotoProperties } from './photo/PhotoProperties.tsx'
import { Stage } from './photo/Stage.tsx'
import { onKey } from './shortcuts.ts'
import { AssetBin } from './ui/AssetBin.tsx'
import { Splitter } from './ui/controls.tsx'
import { setSheet, usePhone, useSheet } from './ui/device.ts'
import { usePrefs } from './ui/prefs.ts'
import { EffectsPanel, HistoryPanel } from './ui/SidePanels.tsx'
import { TopBar } from './ui/TopBar.tsx'
import { ExportVideo } from './video/ExportVideo.tsx'
import { Monitor } from './video/Monitor.tsx'
import { Timeline } from './video/Timeline.tsx'
import { ClipProperties, Mixer } from './video/VideoPanels.tsx'

const isFileDrag = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')

export function App() {
  const mode = useStore((s) => s.mode)
  const exporting = useStore((s) => s.exporting)
  const toast = useStore((s) => s.toast)
  const { left, right, timeline, hidden } = usePrefs()
  const [dropping, setDropping] = useState(false)
  const photo = mode === 'photo'
  const phone = usePhone()

  useEffect(() => {
    const over = (e: DragEvent) => { if (isFileDrag(e)) { e.preventDefault(); setDropping(true) } }
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDropping(false) }
    const drop = (e: DragEvent) => { setDropping(false); if (isFileDrag(e)) { e.preventDefault(); importFiles(e.dataTransfer!.files) } }
    const unload = (e: BeforeUnloadEvent) => { if (hasUnsaved()) e.preventDefault() }
    const on = [['dragover', over], ['dragleave', leave], ['drop', drop], ['beforeunload', unload], ['keydown', onKey]] as [string, EventListener][]
    on.forEach(([n, f]) => addEventListener(n, f))
    addEventListener('pointerdown', endGesture, true)
    addEventListener('focusout', endGesture, true)
    return () => {
      on.forEach(([n, f]) => removeEventListener(n, f))
      removeEventListener('pointerdown', endGesture, true)
      removeEventListener('focusout', endGesture, true)
    }
  }, [])
  useEffect(() => { document.documentElement.dataset.mode = mode }, [mode])

  const rightHidden = hidden.properties && hidden.effects && hidden.history && (photo ? hidden.layers : hidden.mixer)
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      {phone ? <PhoneLayout photo={photo} /> : <main className="flex min-h-0 flex-1">
        {!hidden.assets && <><aside aria-label="Assets" className="flex shrink-0 flex-col bg-panel" style={{ width: left }}><AssetBin /></aside><Splitter pref="left" dir={1} /></>}
        <div className="flex min-w-0 flex-1 flex-col">
          {photo ? <Stage /> : <><Monitor /><Splitter pref="timeline" dir={-1} vertical /><div className="shrink-0" style={{ height: timeline, maxHeight: '60%' }}><Timeline /></div></>}
        </div>
        {!rightHidden && (
          <>
            <Splitter pref="right" dir={-1} />
            <aside aria-label="Inspector" className="flex max-w-[45vw] shrink-0 flex-col overflow-y-auto bg-panel" style={{ width: right }}>
              {photo ? <><PhotoProperties /><EffectsPanel /><LayersPanel /></> : <><ClipProperties /><EffectsPanel /><Mixer /></>}
              <HistoryPanel />
            </aside>
          </>
        )}
      </main>}
      {exporting && (photo ? <ExportPhoto /> : <ExportVideo />)}
      {dropping && <div className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-xl border-2 border-dashed border-accent bg-base/80 text-lg">Drop to import</div>}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center">
        {toast && <p className="max-w-xl rounded-md border border-edge bg-raised px-4 py-2 shadow-xl">{toast}</p>}
      </div>
    </div>
  )
}

function PhoneLayout({ photo }: { photo: boolean }) {
  const open = useSheet((s) => s.open)
  const tabs: [PanelId, string, LucideIcon][] = [
    ['assets', 'Media', FolderOpen], ['properties', 'Edit', SlidersHorizontal], ['effects', 'Effects', Sparkles],
    photo ? ['layers', 'Layers', Layers] : ['mixer', 'Mixer', AudioLines], ['history', 'History', History],
  ]
  const shown = tabs.some(([id]) => id === open) ? open : null
  return (
    <>
      <main className="flex min-h-0 flex-1 flex-col sm:flex-row">
        {photo ? <Stage /> : <Monitor />}
        {!photo && !shown && <div className="h-[48%] shrink-0 border-t border-line sm:h-auto sm:w-1/2 sm:border-l"><Timeline /></div>}
        {shown && (
          <div className="flex h-[48%] shrink-0 flex-col border-t border-edge sm:h-auto sm:w-1/2 sm:border-l">
            {shown === 'assets' && <AssetBin />}
            {shown === 'properties' && (photo ? <PhotoProperties /> : <ClipProperties />)}
            {shown === 'effects' && <EffectsPanel />}
            {shown === 'layers' && <LayersPanel />}
            {shown === 'mixer' && <Mixer />}
            {shown === 'history' && <HistoryPanel />}
          </div>
        )}
      </main>
      <nav aria-label="Panels" className="flex shrink-0 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)]">
        {tabs.map(([id, label, I]) => (
          <button type="button" key={id} aria-pressed={shown === id} onClick={() => setSheet(shown === id ? null : id)} className={`flex h-13 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] ${shown === id ? 'text-accent' : 'text-dim'}`}>
            <I size={19} />{label}
          </button>
        ))}
      </nav>
    </>
  )
}
