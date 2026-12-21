import type { LucideIcon } from 'lucide-react'
import { textDir, tr } from './i18n.ts'

export type BarItem = { label: string; icon: LucideIcon; go: () => void; on?: boolean; off?: boolean }

/** The scrolling row of labelled tools at the bottom of the phone screen. */
export function PhoneBar({ items, label }: { items: BarItem[]; label: string }) {
  return (
    <nav aria-label={label} dir={textDir} className="no-bar flex shrink-0 overflow-x-auto bg-panel px-1 pb-[env(safe-area-inset-bottom)]">
      {items.map(({ label, icon: I, go, on, off }) => (
        <button type="button" key={label} disabled={off} aria-pressed={on} onClick={go} className={`flex h-17 w-17 shrink-0 flex-col items-center justify-center gap-1.5 rounded-lg text-center text-[11px] leading-tight active:bg-hover disabled:opacity-35 ${on ? 'text-accent' : ''}`}>
          <I size={22} strokeWidth={1.75} />{tr(label)}
        </button>
      ))}
    </nav>
  )
}
