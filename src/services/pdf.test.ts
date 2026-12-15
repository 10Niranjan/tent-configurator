import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog } from '../../server/pricing/catalog.ts'
import { quote } from '../../server/pricing/engine.ts'
import type { Configuration, ProductDefinition } from '../core/types.ts'
import { buildSummary, printable } from './pdf.ts'

// A 1 × 1 white JPEG stands in for the screenshots; the PDF only needs something to place.
const PIXEL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

const product = {
  name: 'Canopy tent',
  pantone: { '286 C': '#0033A0' },
  options: [{ id: 'size', label: 'Size', choices: [{ value: '8x8', label: '8 × 8 ft' }] }],
  parts: [
    { id: 'front', label: 'Front peak' },
    { id: 'back', label: 'Back peak' },
  ],
} as unknown as ProductDefinition

const design = (texts: string[]) =>
  ({
    version: 1,
    id: 'cfg_test123',
    productId: 'canopy-tent',
    options: { size: '8x8' },
    baseColor: '#F1B241',
    parts: {
      front: {
        color: '#0033A0',
        layers: [
          { id: 'i', type: 'image', assetId: 'a', x: 0.5, y: 0.5, width: 0.4, rotation: 0 },
          ...texts.map((text, i) => ({
            id: `t${i}`, type: 'text', text, font: 'Anton', size: 0.2, color: '#FFFFFF',
            bold: true, italic: false, align: 'center', x: 0.5, y: 0.8, rotation: 0,
          })),
        ],
      },
      back: { color: '#F1B241', layers: [] },
    },
    assets: { a: { name: 'logo.png', mime: 'image/png', src: 'data:image/png;base64,SECRETPIXELS' } },
  }) as unknown as Configuration

const priced = quote(catalog, {
  productId: 'canopy-tent',
  options: { size: '8x8', frame: 'standard', sideWalls: 'none', halfWalls: 'none' },
  design: { printedParts: 1, logos: 1 },
})

const summary = (config: Configuration, withPrice = true) =>
  buildSummary({
    product,
    config,
    quote: withPrice && priced.ok ? priced : null,
    date: new Date(2026, 11, 15),
    layout: PIXEL,
    snapshots: [{ label: 'Front', image: PIXEL }],
  })

test('the PDF carries the design id, and the design data without image files', () => {
  const doc = summary(design(['ACME']))
  assert.equal(doc.getNumberOfPages(), 3)
  const text = doc.output()
  assert.match(text, /\/Keywords \(cfg_test123\)/)
  for (const expected of ['Production summary', 'logo.png', '286 C, #0033A0', '"assetId": "a"', '$729']) {
    assert.ok(text.includes(expected.replaceAll('(', '\\(')), expected)
  }
  assert.ok(!text.includes('SECRETPIXELS'))
})

test('text the built-in font can’t show is marked in the table and kept exact in the data', () => {
  assert.equal(printable('Café “A” न\nB'), 'Café “A” ? / B')
  const text = summary(design(['नम'])).output()
  assert.ok(text.includes('\\\\u0928\\\\u092e'))
  assert.ok(text.includes('marks a character'))
})

test('many layers flow onto more pages', () => {
  const doc = summary(design(Array.from({ length: 40 }, (_, i) => `Line ${i}`)), false)
  assert.ok(doc.getNumberOfPages() > 3)
  assert.ok(doc.output().includes('couldn'))
})
