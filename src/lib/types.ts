export type Mode = 'photo' | 'video'

/** Non-destructive adjustments. 0 is neutral for every field. */
export type Fx = {
  exposure: number // stops, -3..3
  brightness: number // -100..100
  contrast: number // -100..100
  saturation: number // -100..100
  hue: number // degrees, -180..180
  blur: number // px
  sharpen: number // 0..100
  vignette: number // 0..100
}

export type AssetKind = 'image' | 'video' | 'audio'
export type Asset = {
  id: string
  kind: AssetKind
  name: string
  url: string
  thumb: string
  w: number
  h: number
  duration: number // seconds, 0 for images
  hasAudio: boolean
}

// ---------- photo ----------
export type Point = { x: number; y: number }

type LayerBase = {
  id: string
  name: string
  visible: boolean
  locked: boolean
  opacity: number // 0..1
  blend: GlobalCompositeOperation
  x: number // centre, document pixels
  y: number
  scaleX: number
  scaleY: number
  rotation: number // degrees
  fx: Fx
}
export type ImageLayer = LayerBase & { type: 'image'; raster: string }
export type TextLayer = LayerBase & {
  type: 'text'
  text: string
  font: string
  size: number
  weight: number
  italic: boolean
  align: 'left' | 'center' | 'right'
  color: string
  spacing: number
  lineHeight: number
  shadow: boolean
  shadowColor: string
  shadowBlur: number
  shadowX: number
  shadowY: number
  outline?: string // colour; none when missing
  outlineWidth?: number // % of the text size
  box?: string // colour of a rounded plate behind the text
}
export type ShapeLayer = LayerBase & {
  type: 'shape'
  shape: 'rect' | 'ellipse'
  w: number
  h: number
  fill: string
  stroke: string
  strokeWidth: number
  radius: number
}
export type AdjustmentLayer = LayerBase & { type: 'adjustment' }
export type Layer = ImageLayer | TextLayer | ShapeLayer | AdjustmentLayer

export type PhotoDoc = {
  w: number
  h: number
  layers: Layer[] // bottom first
  selection: Point[] | null // polygon in document pixels
}

// ---------- video ----------
export type AnimProp = 'x' | 'y' | 'scale' | 'rotation' | 'opacity'
export type Keyframe = { t: number; v: number } // t is relative to the clip start
export type TransitionType = 'none' | 'dissolve' | 'dip' | 'slideLeft' | 'slideRight'

export type AnimType = 'fade' | 'pop' | 'rise'

export type Clip = {
  id: string
  track: string
  assetId: string
  kind: AssetKind
  name: string
  start: number // on the timeline
  in: number // offset into the source, seconds
  dur: number // on the timeline
  srcDur: number // full source length, Infinity for images
  speed: number
  volume: number // 0..2
  fadeIn: number
  fadeOut: number
  base: Record<AnimProp, number>
  keys: Partial<Record<AnimProp, Keyframe[]>>
  fx: Fx
  text?: TextLayer // a title: drawn from this instead of an asset
  flip?: boolean // mirrored left to right
  animIn?: AnimType
  animOut?: AnimType
  transition: { type: TransitionType; dur: number } // from the previous clip into this one
}
export type Track = {
  id: string
  kind: 'video' | 'audio'
  visible: boolean
  muted: boolean
  solo: boolean
  volume: number
}
export type Sequence = { w: number; h: number; tracks: Track[]; clips: Clip[]; bg?: string } // bg: a colour, or 'blur' for a blurred copy of the picture

export type Doc = { photo: PhotoDoc; seq: Sequence }
