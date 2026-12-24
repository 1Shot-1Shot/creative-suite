import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fitRatio, moveBox, resizeBox } from './cropbox.ts'

test('crop frame stays inside the picture and keeps its shape', () => {
  assert.deepEqual(fitRatio(200, 100, 1), { x: 50, y: 0, w: 100, h: 100 })
  const b = { x: 50, y: 0, w: 100, h: 100 }
  assert.deepEqual(moveBox(b, 999, 5, 200, 100), { x: 100, y: 0, w: 100, h: 100 })
  assert.deepEqual(resizeBox(b, -1, 0, { x: -20, y: 50 }, null, 200, 100), { x: 0, y: 0, w: 150, h: 100 })
  assert.deepEqual(resizeBox(b, 1, 1, { x: 110, y: 40 }, 1, 200, 100), { x: 50, y: 0, w: 60, h: 60 })
  assert.deepEqual(resizeBox(b, 1, 1, { x: 999, y: 999 }, 1, 200, 100), b)
  assert.ok(resizeBox(b, 1, 0, { x: 0, y: 0 }, null, 200, 100).w > 0)
})
