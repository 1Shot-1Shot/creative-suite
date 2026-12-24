// Small pieces shared by the photo and video editors: stickers, the recording banner and the shortcut list.
import { Square } from 'lucide-react'
import { useEffect, useState } from 'react'
import { doc, get, set } from '../lib/store.ts'
import { addLayer, newText } from '../photo/actions.ts'
import { addTitle } from '../video/actions.ts'
import { stopRecording, useRecording } from '../video/record.ts'
import { Modal } from './controls.tsx'
import { textDir, tr } from './i18n.ts'

const STICKERS = [...'😀😂🥰😍😎🤩😭😡🤔😱🥳😴👍👎👏🙏💪👀🔥✨⭐💯💥💡🎉🎂🎁🎈🎵📍📷🎬🚀🌈🌞🌙🌸🍕☕🍦⚽🏆🐶🐱🦋🌍💖💔💬➡⬅⬆⬇✅❌❓❗']

function addSticker(s: string) {
  if (get().mode === 'video') return addTitle(s)
  const { w, h } = doc().photo
  addLayer({ ...newText({ x: w / 2, y: h / 2 }, Math.min(w, h) / 5), text: s, name: 'Sticker' }, 'Add sticker')
  set({ tool: 'move' })
}

export const Stickers = ({ onPick }: { onPick?: () => void }) => (
  <div className="grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-1">
    {STICKERS.map((s) => <button type="button" key={s} aria-label={s} className="grid h-12 place-items-center rounded-lg text-[28px] leading-none hover:bg-hover active:scale-90" onClick={() => { addSticker(s); onPick?.() }}>{s}</button>)}
  </div>
)

export function RecordingBanner() {
  const since = useRecording((s) => s.since)
  const [, tick] = useState(0)
  useEffect(() => {
    if (since === null) return
    const t = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(t)
  }, [since])
  if (since === null) return null
  const s = Math.floor((Date.now() - since) / 1000)
  return (
    <button type="button" dir={textDir} onClick={stopRecording} className="fixed inset-x-0 top-16 z-40 mx-auto flex h-12 w-fit items-center gap-3 rounded-full bg-red-600 px-5 text-[15px] font-semibold text-white shadow-xl">
      <Square size={16} fill="currentColor" />{tr('Stop recording')} <span className="tabular-nums">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span>
    </button>
  )
}

const KEYS: [string, [string, string][]][] = [
  ['Both', [['Ctrl+Z', 'Undo'], ['Ctrl+Shift+Z', 'Redo'], ['Delete', 'Delete'], ['?', 'Keyboard shortcuts']]],
  ['Video', [['Space', 'Play or pause'], ['Ctrl+K', 'Split'], ['Ctrl+D', 'Duplicate'], ['Shift+Delete', 'Ripple delete'], ['← →', 'One frame'], ['V / C / S', 'Move, razor, snapping']]],
  ['Photo', [['V', 'Move'], ['C', 'Crop'], ['B / E', 'Brush and eraser'], ['[ ]', 'Brush size'], ['T', 'Text'], ['Ctrl+J', 'Duplicate'], ['Ctrl + wheel', 'Zoom']]],
]
export const ShortcutsDialog = ({ onClose }: { onClose: () => void }) => (
  <Modal title="Keyboard shortcuts" onClose={onClose}>
    {KEYS.map(([group, keys]) => (
      <section key={group} dir={textDir}>
        <h3 className="mb-1 font-semibold text-accent">{tr(group)}</h3>
        {keys.map(([k, what]) => <p key={k} className="flex justify-between py-0.5"><span>{tr(what)}</span><kbd dir="ltr" className="font-sans text-dim">{k}</kbd></p>)}
      </section>
    ))}
    <button type="button" className="btn btn-primary self-end" onClick={onClose}>{tr('Close')}</button>
  </Modal>
)
