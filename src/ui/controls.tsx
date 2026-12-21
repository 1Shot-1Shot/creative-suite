import { Check, ChevronDown, ChevronRight, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PanelId } from '../lib/store.ts'
import { setSheet, usePhone } from './device.ts'
import { textDir, tr } from './i18n.ts'
import { togglePref, usePrefs } from './prefs.ts'

export function Icon({ icon: I, label, pressed, size = 15, ...rest }: {
  icon: LucideIcon; label: string; pressed?: boolean; size?: number; onClick?: () => void; disabled?: boolean; popoverTarget?: string
}) {
  return (
    <button type="button" className="icon" title={tr(label)} aria-label={tr(label)} aria-pressed={pressed} {...rest}>
      <I size={size} />
    </button>
  )
}

/** Commits on Enter or blur, so half-typed values such as "-" never reach the document. */
export function NumberField({ value, onChange, min = -Infinity, max = Infinity, label, className = 'w-14' }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; label: string; className?: string
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const n = Number(draft)
    if (draft !== null && draft.trim() !== '' && Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)))
    setDraft(null)
  }
  return (
    <input
      type="text" dir="ltr" inputMode="decimal" aria-label={label} className={`field text-right tabular-nums ${className}`}
      value={draft ?? String(Math.round(value * 100) / 100)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setDraft(null)
      }}
    />
  )
}

export function Slider({ label, value, min, max, step = 1, onChange, reset = 0, children }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; reset?: number; children?: ReactNode
}) {
  return (
    <div className="flex items-center gap-2">
      {children}
      <span className="w-19 shrink-0 text-dim" title="Double-click to reset" onDoubleClick={() => onChange(reset)}>{tr(label)}</span>
      <input type="range" aria-label={tr(label)} min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      <NumberField label={`${label} value`} value={value} min={min} max={max} onChange={onChange} className="w-12 shrink-0" />
    </div>
  )
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2">
      <span className="w-19 shrink-0 text-dim">{tr(label)}</span>
      {children}
    </label>
  )
}

/** Fills the lower part of the phone screen; the picture above stays visible. */
export function Sheet({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex min-h-0 flex-1 flex-col rounded-t-2xl bg-panel">
      <header dir={textDir} className="flex h-13 shrink-0 items-center gap-1 px-4">
        <h2 className="me-auto text-[15px] font-semibold">{tr(title)}</h2>
        {actions}
        <button type="button" aria-label={tr('Done')} className="grid size-10 place-items-center rounded-full bg-accent text-black" onClick={() => setSheet(null)}><Check size={20} /></button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-6 *:shrink-0">{children}</div>
    </section>
  )
}

export function Chips<T extends string | number>({ options, value, onPick }: { options: (readonly [T, string])[]; value?: T; onPick: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2 py-1">
      {options.map(([v, label]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onPick(v)} className="btn min-w-16 rounded-lg aria-pressed:bg-accent aria-pressed:font-semibold aria-pressed:text-black pointer-coarse:h-11">{tr(label)}</button>
      ))}
    </div>
  )
}

export function Panel({ id, title, actions, children, grow }: { id: PanelId; title: string; actions?: ReactNode; children: ReactNode; grow?: boolean }) {
  const collapsed = usePrefs((s) => s.collapsed[id])
  const hidden = usePrefs((s) => s.hidden[id])
  const phone = usePhone()
  if (phone)
    return (
      <Sheet title={title} actions={actions}>{children}</Sheet>
    )
  if (hidden) return null
  return (
    <section aria-label={title} className={`flex flex-col border-b border-line bg-panel ${grow && !collapsed ? 'min-h-72 flex-1' : 'shrink-0'}`}>
      <header className="flex h-8 shrink-0 items-center pr-1">
        <button type="button" aria-expanded={!collapsed} className="flex h-full flex-1 items-center gap-1 px-2 font-semibold hover:text-white" onClick={() => togglePref('collapsed', id)}>
          {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          {tr(title)}
        </button>
        {!collapsed && actions}
      </header>
      {!collapsed && <div className={`flex flex-col gap-1.5 px-2.5 pb-3 ${grow ? 'min-h-0 flex-1 overflow-y-auto' : ''}`}>{children}</div>}
    </section>
  )
}

export const Hint = ({ children }: { children: ReactNode }) => <p dir="auto" className="py-1 leading-relaxed text-dim">{typeof children === 'string' ? tr(children) : children}</p>

/** Drag bar between two areas. `dir` is +1 when moving right/down should grow the target. */
export function Splitter({ pref, dir, vertical }: { pref: 'left' | 'right' | 'timeline'; dir: 1 | -1; vertical?: boolean }) {
  const size = usePrefs((s) => s[pref])
  const [min, max] = vertical ? [160, 620] : [160, 520]
  const resize = (v: number) => usePrefs.setState({ [pref]: Math.min(max, Math.max(min, v)) })
  return (
    <div
      role="separator" tabIndex={0} aria-label={`Resize ${pref} area`} aria-orientation={vertical ? 'horizontal' : 'vertical'}
      aria-valuenow={size} aria-valuemin={min} aria-valuemax={max}
      className={`shrink-0 bg-line hover:bg-accent ${vertical ? 'h-1 cursor-row-resize' : 'w-1 cursor-col-resize'}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const from = vertical ? e.clientY : e.clientX
        const el = e.currentTarget
        el.onpointermove = (m) => resize(size + dir * ((vertical ? m.clientY : m.clientX) - from))
        el.onlostpointercapture = () => (el.onpointermove = null)
      }}
      onKeyDown={(e) => {
        const d = { ArrowLeft: -16, ArrowUp: -16, ArrowRight: 16, ArrowDown: 16 }[e.key]
        if (d) { e.stopPropagation(); resize(size + dir * d) }
      }}
    />
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current!.showModal(), [])
  return (
    <dialog ref={ref} aria-label={title} className="w-96 max-w-[calc(100vw-1.5rem)] p-5" onCancel={(e) => { e.preventDefault(); onClose() }}>
      <h2 dir="auto" className="mb-4 text-lg font-semibold text-ink">{tr(title)}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </dialog>
  )
}
