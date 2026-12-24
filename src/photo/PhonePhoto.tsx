import { Brush, Circle, Crop, Eraser, FolderOpen, History, ImagePlus, Lasso, Layers, MousePointer2, Pencil, Pipette, Smile, SlidersHorizontal, Sparkles, Square, SquareDashed, Type } from 'lucide-react'
import { doc, get, set, toast, useStore, type PhotoTool } from '../lib/store.ts'
import { AssetBin } from '../ui/AssetBin.tsx'
import { Sheet } from '../ui/controls.tsx'
import { setSheet, useSheet } from '../ui/device.ts'
import { Stickers } from '../ui/Extras.tsx'
import { PhoneBar, type BarItem } from '../ui/PhoneBar.tsx'
import { pickMedia } from '../ui/pick.ts'
import { FxSliders, HistoryPanel, Looks } from '../ui/SidePanels.tsx'
import { addImage, addText } from './actions.ts'
import { LayersPanel } from './LayersPanel.tsx'
import { PhotoProperties } from './PhotoProperties.tsx'
import { Stage } from './Stage.tsx'

/** Filters need a layer: use the selected one, or the topmost image. */
function openFx(sheet: string) {
  const { layers } = doc().photo
  const l = layers.find((x) => x.id === get().layerId) ?? layers.findLast((x) => x.type === 'image') ?? layers.at(-1)
  if (!l) return toast('Add an image first')
  set({ layerId: l.id })
  setSheet(sheet)
}

export function PhonePhoto() {
  const sheet = useSheet((s) => s.open)
  const tool = useStore((s) => s.tool)
  const pick = (t: PhotoTool, label: string, icon: BarItem['icon']): BarItem => ({ label, icon, on: tool === t, go: () => set({ tool: t }) })
  const items: BarItem[] = [
    { label: 'Add photo', icon: ImagePlus, go: async () => (await pickMedia('image/*')).forEach((a) => addImage(a)) },
    { label: 'Filters', icon: Sparkles, go: () => openFx('filters') },
    { label: 'Adjust', icon: SlidersHorizontal, go: () => openFx('adjust') },
    pick('crop', 'Crop', Crop),
    { label: 'Text', icon: Type, go: () => {
      const { w, h } = doc().photo
      addText({ x: w / 2, y: h / 2 })
      set({ tool: 'move' })
      setSheet('properties')
      setTimeout(() => (document.getElementById('text-content') as HTMLTextAreaElement | null)?.select())
    } },
    { label: 'Stickers', icon: Smile, go: () => setSheet('stickers') },
    pick('brush', 'Brush', Brush), pick('eraser', 'Eraser', Eraser), pick('move', 'Move', MousePointer2),
    { label: 'Edit', icon: Pencil, go: () => setSheet('properties') },
    { label: 'Layers', icon: Layers, go: () => setSheet('layers') },
    pick('rect', 'Rectangle', Square), pick('ellipse', 'Ellipse', Circle),
    pick('marquee', 'Marquee select', SquareDashed), pick('lasso', 'Lasso select', Lasso), pick('eyedropper', 'Eyedropper', Pipette),
    { label: 'Media', icon: FolderOpen, go: () => setSheet('assets') },
    { label: 'History', icon: History, go: () => setSheet('history') },
  ]
  const content =
    sheet === 'filters' ? <Sheet title="Filters"><Looks /></Sheet>
    : sheet === 'adjust' ? <Sheet title="Adjust"><FxSliders /></Sheet>
    : sheet === 'stickers' ? <Sheet title="Stickers"><Stickers onPick={() => setSheet(null)} /></Sheet>
    : sheet === 'properties' ? <PhotoProperties />
    : sheet === 'layers' ? <LayersPanel />
    : sheet === 'assets' ? <AssetBin />
    : sheet === 'history' ? <HistoryPanel />
    : null
  return (
    <main className={`flex min-h-0 flex-1 flex-col ${content ? 'sm:flex-row' : ''}`}>
      <Stage />
      {content ? <div className="flex h-[42%] shrink-0 flex-col sm:h-auto sm:w-1/2">{content}</div> : <PhoneBar label="Tools" items={items} />}
    </main>
  )
}
