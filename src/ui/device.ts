import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import type { PanelId } from '../lib/store.ts'

const phone = matchMedia('(max-width: 899px), (max-height: 500px) and (pointer: coarse)')
export const isPhone = () => phone.matches
export const isTouch = matchMedia('(pointer: coarse)').matches
export const usePhone = () =>
  useSyncExternalStore((cb) => { phone.addEventListener('change', cb); return () => phone.removeEventListener('change', cb) }, isPhone)

/** The panel shown in the phone layout's bottom sheet. */
export const useSheet = create<{ open: PanelId | null }>(() => ({ open: null }))
export const setSheet = (open: PanelId | null) => useSheet.setState({ open })
