import { currentLayer, doc, get, patchLayer, redo, set, toast, undo, type PhotoTool } from './lib/store.ts'
import { deleteLayer, duplicateLayer, fillSelection, moveLayer, setSelection } from './photo/actions.ts'
import { deleteClip, duplicateClip, split } from './video/actions.ts'
import { step } from './video/Monitor.tsx'
import { seek, togglePlay } from './video/player.ts'
import { seqDuration } from './video/timeline.ts'

const TOOL_KEYS: Record<string, PhotoTool> = {
  KeyV: 'move', KeyM: 'marquee', KeyL: 'lasso', KeyC: 'crop', KeyI: 'eyedropper', KeyB: 'brush', KeyE: 'eraser', KeyT: 'text', KeyU: 'rect', KeyO: 'ellipse',
}
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

function photoKey(e: KeyboardEvent, code: string, mod: boolean): boolean {
  const l = currentLayer()
  if (mod) {
    const i = doc().photo.layers.findIndex((x) => x.id === l?.id)
    if (code === 'KeyD') setSelection(null)
    else if (code === 'KeyJ') duplicateLayer()
    else if (code === 'BracketRight') l && moveLayer(l.id, i + 1)
    else if (code === 'BracketLeft') l && moveLayer(l.id, i - 1)
    else return false
  } else if (TOOL_KEYS[code]) set({ tool: TOOL_KEYS[code] })
  else if (code === 'BracketLeft' || code === 'BracketRight') {
    set((s) => ({ brush: { ...s.brush, size: Math.min(500, Math.max(1, Math.round(s.brush.size * (code === 'BracketLeft' ? 0.85 : 1.18) + (code === 'BracketLeft' ? 0 : 1)))) } }))
  } else if (code === 'Delete' || code === 'Backspace') doc().photo.selection && l?.type === 'image' ? fillSelection(true) : deleteLayer()
  else if (ARROWS[code] && l && !l.locked) {
    const [x, y] = ARROWS[code].map((v) => v * (e.shiftKey ? 10 : 1))
    patchLayer(l.id, { x: l.x + x, y: l.y + y }, 'Nudge', 'nudge')
  } else return false
  return true
}

function videoKey(e: KeyboardEvent, code: string, mod: boolean): boolean {
  if (mod) {
    if (code === 'KeyK') split()
    else if (code === 'KeyD') duplicateClip()
    else return false
    return true
  }
  switch (code) {
    case 'Space': togglePlay(); break
    case 'KeyV': set({ razor: false }); break
    case 'KeyC': set({ razor: true }); break
    case 'KeyS': set((s) => ({ snapping: !s.snapping })); break
    case 'Delete': case 'Backspace': deleteClip(e.shiftKey); break
    case 'ArrowLeft': step(e.shiftKey ? -10 : -1); break
    case 'ArrowRight': step(e.shiftKey ? 10 : 1); break
    case 'Home': seek(0); break
    case 'End': seek(seqDuration(doc().seq)); break
    default: return false
  }
  return true
}

// Physical key codes, so shortcuts also work with a Hebrew (or any other) keyboard layout active
export function onKey(e: KeyboardEvent) {
  const el = e.target as HTMLElement
  if (el.matches('input:not([type=range],[type=checkbox],[type=color]), textarea, select') || document.querySelector('dialog[open]') || get().home || e.altKey) return
  const mod = e.ctrlKey || e.metaKey
  const code = e.code || e.key // on-screen keyboards may leave code empty
  if (el.matches('[type=range]') && /^(Arrow|Home|End)/.test(code)) return
  if (mod && code === 'KeyZ') e.shiftKey ? redo() : undo()
  else if (mod && code === 'KeyY') redo()
  else if (mod && code === 'KeyS') toast(get().saved === 'off' ? 'Not saved' : 'Everything is saved automatically')
  else if (e.key === '?') set({ help: true })
  else if (!(get().mode === 'photo' ? photoKey(e, code, mod) : videoKey(e, code, mod))) return
  e.preventDefault()
}
