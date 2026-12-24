import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Clip, Track } from '../lib/types.ts'
import * as T from './timeline.ts'

const clip = (o: Partial<Clip> = {}): Clip => ({
  id: 'a', track: 'V1', assetId: 'x', kind: 'video', name: 'a', start: 0, in: 0, dur: 10, srcDur: 10, speed: 1,
  volume: 1, fadeIn: 0, fadeOut: 0, base: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 }, keys: {},
  fx: { exposure: 0, brightness: 0, contrast: 0, saturation: 0, hue: 0, blur: 0, sharpen: 0, vignette: 0 },
  transition: { type: 'none', dur: 1 }, ...o,
})
const spans = (cs: Clip[]) => cs.map((c) => [c.start, T.clipEnd(c)]).sort((a, b) => a[0] - b[0])

test('split keeps source continuity at any speed, and animation', () => {
  const c = clip({ start: 2, in: 1, dur: 4, speed: 2, keys: { x: [{ t: 0, v: 0 }, { t: 4, v: 100 }] } })
  const [l, r] = T.splitClip(c, 3)!
  assert.deepEqual([l.start, l.dur, l.in, r.start, r.dur, r.in], [2, 1, 1, 3, 3, 3])
  for (const t of [3, 4, 5.5]) {
    assert.equal(T.sourceTime(r, t), T.sourceTime(c, t))
    assert.equal(T.animValue(r, 'x', t), T.animValue(c, 'x', t))
  }
  assert.equal(T.splitClip(c, 2), null)
})

test('trim stops at the source limits and at neighbours', () => {
  const c = clip({ start: 5, in: 2, dur: 4 })
  assert.equal(T.trimStart(c, 0).start, 3)
  assert.equal(T.trimEnd(c, 99).dur, 8)
  const wall = clip({ id: 'b', start: 10 })
  assert.equal(T.clipEnd(T.trimWithin([c, wall], c, 'end', 99)), 10)
})

test('placing a clip overwrites: covers, trims and splits', () => {
  assert.deepEqual(spans(T.placeClip([clip()], clip({ id: 'n', start: 4, dur: 2 }))), [[0, 4], [4, 6], [6, 10]])
  assert.deepEqual(spans(T.placeClip([clip({ start: 1, dur: 2 })], clip({ id: 'n', start: 0 }))), [[0, 10]])
  assert.equal(T.placeClip([clip({ track: 'V2' })], clip({ id: 'n' })).length, 2)
})

test('ripple delete closes the gap on that track only', () => {
  const r = T.rippleDelete([clip({ dur: 3 }), clip({ id: 'b', start: 3 }), clip({ id: 'c', track: 'A1', start: 3 })], 'a')
  assert.deepEqual(r.map((c) => c.start), [0, 3])
})

test('speed change ripples and scales keyframes', () => {
  const r = T.setSpeed([clip({ keys: { x: [{ t: 10, v: 1 }] } }), clip({ id: 'b', start: 10 })], 'a', 2)
  assert.deepEqual([r[0].dur, r[1].start, r[0].keys.x![0].t], [5, 5, 5])
})

test('keyframes, snapping and transitions', () => {
  const k = T.setKey(T.setKey([], 2, 20), 0, 0)
  assert.deepEqual([-1, 1, 9].map((t) => T.interpolate(k, 5, t)), [0, 10, 20])
  assert.equal(T.interpolate([], 5, 1), 5)
  assert.equal(T.setKey(k, 2, 7).length, 2)
  assert.equal(T.snap(1.05, [1, 3], 0.1), 1)
  assert.equal(T.snap(1.5, [1, 3], 0.1), 1.5)
  const c = clip({ transition: { type: 'dissolve', dur: 2 } })
  assert.deepEqual([T.transitionProgress(c, 1), T.transitionProgress(c, 2)], [0.5, null])
})

test('mute, solo and fades', () => {
  const tr = (o: Partial<Track>): Track => ({ id: 'A1', kind: 'audio', visible: true, muted: false, solo: false, volume: 0.5, ...o })
  const tracks = [tr({}), tr({ id: 'A2', solo: true }), tr({ id: 'A3', solo: true, muted: true })]
  assert.deepEqual(['A1', 'A2', 'A3'].map((i) => T.trackGain(tracks, i)), [0, 0.5, 0])
  const c = clip({ fadeIn: 2, fadeOut: 2 })
  assert.deepEqual([0, 1, 5, 9, 10].map((t) => T.clipGain(c, t)), [0, 0.5, 1, 0.5, 0])
})

test('main track packs in order and leaves other tracks alone', () => {
  const cs = [clip({ id: 'b', start: 20, dur: 2 }), clip({ start: 5, dur: 3 }), clip({ id: 'x', track: 'V2', start: 9 })]
  assert.deepEqual(T.packMain(cs).map((c) => c.start), [3, 0, 9])
  assert.deepEqual(T.packMain(cs, ['b', 'a']).map((c) => c.start), [0, 2, 9])
})

test('titles and overlays follow their main clip', () => {
  const a = clip({ dur: 4 })
  const b = clip({ id: 'b', start: 4, dur: 6 })
  const title = clip({ id: 't', track: 'V3', kind: 'image', srcDur: Infinity, start: 5, dur: 2 })
  const music = clip({ id: 'm', track: 'A1', kind: 'audio', start: 5 })
  const start = (cs: Clip[], id: string) => cs.find((c) => c.id === id)?.start
  const all = [a, b, title, music]
  const swapped = T.follow(all, T.packMain(all, ['b', 'a']))
  assert.deepEqual([start(swapped, 't'), start(swapped, 'm')], [1, 5])
  assert.equal(start(T.follow(all, T.rippleDelete(all, 'a')), 't'), 1)
  assert.equal(start(T.follow(all, T.rippleDelete(all, 'b')), 't'), undefined)
  assert.equal(start(T.follow(all, T.setSpeed(all, 'b', 2)), 't'), 4.5)
  assert.equal(start(T.follow(all, T.packMain(all.map((c) => (c.id === 'b' ? T.trimStart(c, 5.5) : c)))), 't'), 4) // its moment was trimmed off
  // One title on each clip: after the swap neither overlaps the other
  const two = [a, b, clip({ id: 's', track: 'V3', kind: 'image', srcDur: Infinity, start: 3, dur: 3 }), { ...title, start: 9 }]
  const r = T.follow(two, T.packMain(two, ['b', 'a'])).filter((c) => c.track === 'V3').sort((x, y) => x.start - y.start)
  assert.ok(T.clipEnd(r[0]) <= r[1].start + 1e-9)
})

test('entrance, exit and fitting', () => {
  const c = clip({ animIn: 'fade', animOut: 'pop' })
  assert.ok(Math.abs(T.entrance(c, 0.2).alpha - 0.5) < 1e-9)
  assert.deepEqual(T.entrance(c, 5), { alpha: 1, scale: 1, dy: 0 })
  assert.ok(T.entrance(c, 9.9).scale < 1)
  const [l, r] = T.splitClip(c, 5)!
  assert.deepEqual([l.animIn, l.animOut, r.animIn, r.animOut], ['fade', undefined, undefined, 'pop'])
  assert.equal(T.fitScale(1080, 1920, 1080, 1920, 0, false), 1)
  assert.equal(T.fitScale(1920, 1080, 1080, 1920, 90, true), 1920 / 1080)
})

test('timecode rolls over', () => assert.equal(T.timecode(3661.5), '01:01:01:15'))
