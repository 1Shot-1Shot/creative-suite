import assert from 'node:assert/strict'
import { test } from 'node:test'
import { autoFx } from './autofx.ts'

const ramp = (from: number, to: number) => new Uint8ClampedArray(Array.from({ length: 256 }, (_, i) => { const v = from + ((to - from) * i) / 255; return [v, v, v, 255] }).flat())

test('auto lifts a dark picture, stretches a flat one and leaves a full one nearly alone', () => {
  const dark = autoFx(ramp(0, 80))
  assert.ok(dark.exposure === 1 && dark.brightness > 0)
  assert.ok(autoFx(ramp(90, 240)).contrast > 10)
  const full = autoFx(ramp(0, 255))
  assert.ok(full.exposure < 0.05 && Math.abs(full.brightness) < 5 && full.contrast < 3)
  assert.equal(autoFx(new Uint8ClampedArray(8)).exposure, 0) // fully transparent
})
