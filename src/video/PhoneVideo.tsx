import { AudioLines, Blend, ChevronLeft, ChevronRight, Copy, FolderOpen, Gauge, History, Layers2, Mic, Move, Music, PaintBucket, Pencil, Proportions, Scissors, Smile, SlidersHorizontal, Sparkles, SplitSquareHorizontal, Trash2, WandSparkles, Type, Volume2 } from 'lucide-react'
import { currentClip, editClips, get, patchClip, set, toast, useSeq, useStore } from '../lib/store.ts'
import { AssetBin } from '../ui/AssetBin.tsx'
import { Chips, Hint, Sheet, Slider } from '../ui/controls.tsx'
import { setSheet, useSheet } from '../ui/device.ts'
import { hebrew } from '../ui/i18n.ts'
import { Stickers } from '../ui/Extras.tsx'
import { PhoneBar, type BarItem } from '../ui/PhoneBar.tsx'
import { pickMedia, VISUAL } from '../ui/pick.ts'
import { ApplyToAll, FxSliders, HistoryPanel, Looks } from '../ui/SidePanels.tsx'
import { addAudio, addOverlay, addTitle, clipAtPlayhead, deleteClip, duplicateClip, split, toggleOverlay } from './actions.ts'
import { Monitor, RATIOS, setRatio } from './Monitor.tsx'
import { PhoneTimeline } from './PhoneTimeline.tsx'
import { toggleRecording, useRecording } from './record.ts'
import { follow, setSpeed } from './timeline.ts'
import { AnimationFields, BackgroundFields, Mixer, MotionFields, SoundFields, SpeedFields, TitleFields, TransitionFields, useHasAudio } from './VideoPanels.tsx'

const SPEEDS = [0.25, 0.5, 1, 1.5, 2, 4].map((v) => [v, `${v}x`] as const)

const clipCount = () => get().history[get().idx].doc.seq.clips.length

/** Opens a tool for the selected clip, or for the one under the playhead. */
function open(sheet: string | null) {
  const c = currentClip() ?? clipAtPlayhead(!!sheet)
  if (!c) return toast('Move the playhead onto a clip first')
  set({ clipId: c.id })
  setSheet(sheet)
}

function newTitle() {
  const n = clipCount()
  addTitle()
  if (clipCount() === n) return
  setSheet('title')
  setTimeout(() => (document.getElementById('text-content') as HTMLTextAreaElement | null)?.select())
}

export function PhoneVideo() {
  const sheet = useSheet((s) => s.open)
  const seq = useSeq()
  const clipId = useStore((s) => s.clipId)
  const c = seq.clips.find((x) => x.id === clipId)
  const hasAudio = useHasAudio(c)
  const audio = c?.kind === 'audio'
  const recording = useRecording((s) => s.since !== null)
  const clipTools: (BarItem | false)[] = c ? [
    { label: 'Back', icon: hebrew ? ChevronRight : ChevronLeft, go: () => set({ clipId: null }) },
    { label: 'Split', icon: SplitSquareHorizontal, go: split },
    { label: 'Delete', icon: Trash2, go: () => deleteClip(c.track === 'V1') },
    !!c.text && { label: 'Edit text', icon: Pencil, go: () => setSheet('title') },
    c.kind !== 'image' && { label: 'Speed', icon: Gauge, go: () => setSheet('speed') },
    hasAudio && { label: 'Volume', icon: Volume2, go: () => setSheet('volume') },
    !audio && { label: 'Move & size', icon: Move, go: () => setSheet('motion') },
    !audio && { label: 'Filters', icon: Sparkles, go: () => setSheet('filters') },
    !audio && { label: 'Adjust', icon: SlidersHorizontal, go: () => setSheet('adjust') },
    !audio && { label: 'Animation', icon: WandSparkles, go: () => setSheet('animation') },
    !audio && { label: 'Transition', icon: Blend, go: () => setSheet('transition') },
    { label: 'Duplicate', icon: Copy, go: duplicateClip },
    !audio && !c.text && { label: c.track === 'V1' ? 'Overlay' : 'To main', icon: Layers2, go: toggleOverlay },
  ] : []
  const none = !seq.clips.length
  const mainTools: BarItem[] = [
    { label: 'Edit', icon: Scissors, go: () => open(null), off: none },
    { label: 'Audio', icon: Music, go: async () => addAudio(await pickMedia('audio/*')) },
    { label: 'Text', icon: Type, go: newTitle },
    { label: 'Stickers', icon: Smile, go: () => setSheet('stickers') },
    { label: 'Voice', icon: Mic, on: recording, go: toggleRecording },
    { label: 'Overlay', icon: Layers2, go: async () => addOverlay(await pickMedia(VISUAL)) },
    { label: 'Filters', icon: Sparkles, go: () => open('filters'), off: none },
    { label: 'Adjust', icon: SlidersHorizontal, go: () => open('adjust'), off: none },
    { label: 'Ratio', icon: Proportions, go: () => setSheet('ratio') },
    { label: 'Background', icon: PaintBucket, go: () => setSheet('background') },
    { label: 'Sound', icon: AudioLines, go: () => setSheet('mixer') },
    { label: 'Media', icon: FolderOpen, go: () => setSheet('assets') },
    { label: 'History', icon: History, go: () => setSheet('history') },
  ]

  const body = () => {
    if (sheet === 'ratio') return <Sheet title="Ratio"><Chips options={Object.keys(RATIOS).map((k) => [k, k] as const)} value={Object.keys(RATIOS).find((k) => RATIOS[k][0] === seq.w && RATIOS[k][1] === seq.h)} onPick={setRatio} /></Sheet>
    if (sheet === 'background') return <Sheet title="Background"><BackgroundFields /></Sheet>
    if (sheet === 'stickers') return <Sheet title="Stickers"><Stickers onPick={() => setSheet(null)} /></Sheet>
    if (sheet === 'mixer') return <Mixer />
    if (sheet === 'assets') return <AssetBin />
    if (sheet === 'history') return <HistoryPanel />
    if (!c) return null
    if (sheet === 'title' && c.text) return <Sheet title="Text"><TitleFields c={c} /></Sheet>
    if (sheet === 'speed') return <Sheet title="Speed"><Chips options={SPEEDS} value={c.speed} onPick={(v) => editClips('Clip speed', (cs) => follow(cs, setSpeed(cs, c.id, v)))} /><SpeedFields c={c} /></Sheet>
    if (sheet === 'volume' && hasAudio) return <Sheet title="Volume"><SoundFields c={c} /></Sheet>
    if (audio) return null
    if (sheet === 'motion') return <Sheet title="Move & size"><Hint>Drag or pinch the picture to move and resize it.</Hint><MotionFields c={c} w={seq.w} h={seq.h} /></Sheet>
    if (sheet === 'filters') return <Sheet title="Filters"><Looks /><ApplyToAll what="fx" /></Sheet>
    if (sheet === 'adjust') return <Sheet title="Adjust"><Slider label="Opacity" min={0} max={100} reset={100} value={Math.round(c.base.opacity * 100)} onChange={(v) => patchClip(c.id, { base: { ...c.base, opacity: v / 100 } }, 'Opacity', 'op')} /><FxSliders /><ApplyToAll what="fx" /></Sheet>
    if (sheet === 'animation') return <Sheet title="Animation"><AnimationFields c={c} /></Sheet>
    if (sheet === 'transition') return <Sheet title="Transition"><TransitionFields c={c} /></Sheet>
    return null
  }
  const content = body()
  return (
    <main className="flex min-h-0 flex-1 flex-col sm:flex-row">
      <Monitor />
      <div className="flex h-[46%] shrink-0 flex-col sm:h-auto sm:w-1/2">
        {content ?? <><PhoneTimeline /><PhoneBar label="Tools" items={c ? clipTools.filter((t): t is BarItem => !!t) : mainTools} /></>}
      </div>
    </main>
  )
}
