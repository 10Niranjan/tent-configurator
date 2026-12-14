// npm test. Node runs this TypeScript directly, no test framework needed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseColor } from './color.ts'
import { createConfiguration, restoreConfiguration } from './configuration.ts'
import { partAt, partFrame, toImage, toPart } from './geometry.ts'
import { beginGesture, endGesture, record, redo, startHistory, undo } from './history.ts'
import type { ProductDefinition } from './types.ts'

const close = (actual: number[], expected: number[]) =>
  actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-9, `${actual} is not ${expected}`))

// A strip down the left edge of the print image, like a left valance: tall on the image but wide
// on the tent, because its top points right (up = 90).
const strip = { up: 90, points: [0, 0.2, 0.1, 0.2, 0.1, 0.8, 0, 0.8] }

test('a turned part gets its upright size', () => {
  const frame = partFrame(strip)
  close([frame.cx, frame.cy, frame.width, frame.height], [0.05, 0.5, 0.6, 0.1])
})

test('the top of a part turned 90° is on the right of the image', () => {
  const frame = partFrame(strip)
  close(toImage(frame, 0.5, 0), [0.1, 0.5])
  close(toImage(frame, 0, 0.5), [0.05, 0.2])
})

test('toPart undoes toImage', () => {
  for (const up of [0, 90, 180, -90]) {
    const frame = partFrame({ ...strip, up })
    close(toPart(frame, ...toImage(frame, 0.3, 0.8)), [0.3, 0.8])
  }
})

test('partAt finds the part under a point', () => {
  const outlines = { strip, square: { up: 0, points: [0.5, 0.5, 0.6, 0.5, 0.6, 0.6, 0.5, 0.6] } }
  assert.equal(partAt(outlines, 0.05, 0.5), 'strip')
  assert.equal(partAt(outlines, 0.55, 0.55), 'square')
  assert.equal(partAt(outlines, 0.3, 0.3), null)
})

test('undo and redo step through changes, and a new change drops the redo steps', () => {
  let h = record(record(startHistory('a'), 'b'), 'c')
  h = undo(h)
  assert.equal(h.present, 'b')
  h = redo(h)
  assert.equal(h.present, 'c')
  h = record(undo(h), 'd')
  assert.deepEqual([h.past, h.present, h.future], [['a', 'b'], 'd', []])
  assert.equal(undo(undo(undo(h))).present, 'a')
})

test('a whole gesture is one undo step', () => {
  let h = beginGesture(startHistory(0))
  for (let x = 1; x <= 30; x++) h = record(h, x)
  h = endGesture(h)
  assert.deepEqual([h.past, h.present], [[0], 30])
  assert.equal(undo(h).present, 0)
})

test('a gesture that changes nothing adds no step', () => {
  const h = endGesture(beginGesture(startHistory(1)))
  assert.deepEqual(h.past, [])
})

const product = {
  id: 'tent',
  options: [{ id: 'size', label: 'Size', choices: [{ value: 's', label: 'S' }, { value: 'l', label: 'L' }], default: 'l' }],
  parts: [{ id: 'roof', label: 'Roof', group: 'roof' }],
  baseColor: '#F1B241',
} as unknown as ProductDefinition

test('a fresh design uses the defaults', () => {
  const config = createConfiguration(product)
  assert.deepEqual(config.options, { size: 'l' })
  assert.deepEqual(config.parts, { roof: { color: '#F1B241', layers: [] } })
})

test('saved data that no longer fits falls back to defaults', () => {
  assert.equal(restoreConfiguration(product, null), null)
  assert.equal(restoreConfiguration(product, { version: 1, productId: 'chair' }), null)
  const restored = restoreConfiguration(product, {
    version: 1,
    productId: 'tent',
    options: { size: 'xxl' },
    parts: { roof: { color: '#000000', layers: [] }, wall: { color: '#ffffff', layers: [] } },
  })
  assert.deepEqual(restored?.options, { size: 'l' })
  assert.deepEqual(Object.keys(restored?.parts ?? {}), ['roof'])
  assert.equal(restored?.parts.roof.color, '#000000')
})

test('colour fields take hex values and Pantone names', () => {
  const pantone = { '185 C': '#E4002B', 'Process Blue C': '#0085CA' }
  assert.equal(parseColor('#e4002b', pantone), '#E4002B')
  assert.equal(parseColor('f00', pantone), '#FF0000')
  assert.equal(parseColor('185', pantone), '#E4002B')
  assert.equal(parseColor('pantone 185c', pantone), '#E4002B')
  assert.equal(parseColor('process blue', pantone), '#0085CA')
  assert.equal(parseColor('999 C', pantone), null)
  assert.equal(parseColor('#12345', pantone), null)
})
