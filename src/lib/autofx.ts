import type { Fx } from './types.ts'

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** One-tap improvement from a small copy's RGBA pixels: opens up dark or flat pictures, and hardly touches good ones. */
export function autoFx(px: Uint8ClampedArray): Pick<Fx, 'exposure' | 'brightness' | 'contrast' | 'saturation'> {
  const light: number[] = []
  for (let i = 0; i < px.length; i += 4)
    if (px[i + 3] > 127) light.push((px[i] * 0.2126 + px[i + 1] * 0.7152 + px[i + 2] * 0.0722) / 255)
  if (!light.length) return { exposure: 0, brightness: 0, contrast: 0, saturation: 0 }
  light.sort((a, b) => a - b)
  const at = (q: number) => light[Math.floor(q * (light.length - 1))]
  // Same order as the shader: exposure multiplies, brightness adds, contrast stretches around the middle
  const exposure = clamp(Math.log2(0.95 / Math.max(at(0.98), 0.05)), 0, 1)
  const k = 2 ** exposure
  const gain = clamp(0.9 / Math.max((at(0.98) - at(0.02)) * k, 0.05), 1, 1.35)
  const lift = clamp((0.47 - at(0.5) * k) / 2, -0.08, 0.1)
  return {
    exposure: Math.round(exposure * 20) / 20,
    brightness: Math.round(lift * 200),
    contrast: Math.round(((Math.atan(gain) * 4) / Math.PI - 1) * 100),
    saturation: 10,
  }
}
