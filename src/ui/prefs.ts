import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { PanelId } from '../lib/store.ts'

/** Workspace layout, remembered between visits. */
export const usePrefs = create(
  persist(
    () => ({
      collapsed: {} as Partial<Record<PanelId, boolean>>,
      hidden: { assets: innerWidth < 900 } as Partial<Record<PanelId, boolean>>,
      left: 220,
      right: 290,
      timeline: 330,
    }),
    { name: 'creative-suite-layout' },
  ),
)
export const togglePref = (map: 'collapsed' | 'hidden', id: PanelId) =>
  usePrefs.setState((s) => ({ [map]: { ...s[map], [id]: !s[map][id] } }))
