import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog } from '../../server/pricing/catalog.ts'
import { quote } from '../../server/pricing/engine.ts'
import type { Configuration, ProductDefinition } from '../core/types.ts'
import { buildCartAdd } from './cart.ts'

const product = {
  parts: [
    { id: 'front', label: 'Front peak' },
    { id: 'back', label: 'Back peak' },
    { id: 'left', label: 'Left peak' },
  ],
  pantone: { '286 C': '#0033A0' },
} as unknown as ProductDefinition

const config = {
  baseColor: '#F1B241',
  parts: {
    front: {
      color: '#0033A0',
      layers: [
        { id: 'a', type: 'image', assetId: 'logo', x: 0.5, y: 0.5, width: 0.4, rotation: 0 },
        { id: 'b', type: 'text', text: 'ACME\nEVENTS', x: 0.5, y: 0.8, rotation: 0 },
      ],
    },
    back: { color: '#F1B241', layers: [] },
    left: { color: '#F1B241', layers: [{ id: 'c', type: 'text', text: 'Hi', x: 0.5, y: 0.5, rotation: 0 }] },
  },
  assets: { logo: { name: 'logo.png' } },
} as unknown as Configuration

test('the cart request has the tent, the walls and one fee line', () => {
  const priced = quote(catalog, {
    productId: 'canopy-tent',
    options: { size: '8x8', frame: 'standard', sideWalls: '1-single', halfWalls: 'none' },
    design: { printedParts: 5, logos: 3 },
  })
  assert.ok(priced.ok)
  const { items } = buildCartAdd(config, priced, 'cfg_test', product)

  assert.deepEqual(
    items.map((i) => [i.id, i.quantity]),
    [
      [priced.variantId, 1],
      [catalog.addOns.sideWalls.variants.find((v) => v.options.size === '8x8' && v.options.sideWalls === '1-single')!.id, 1],
      [catalog.feeVariant.id, 45 + 20],
    ],
  )
  assert.ok(items.every((i) => i.properties._config_id === 'cfg_test'))
  // What the price says and what Shopify will charge are the same.
  const charged = items.reduce((sum, item) => {
    const all = [...Object.values(catalog.products), ...Object.values(catalog.addOns)].flatMap((p) => p.variants)
    const price = item.id === catalog.feeVariant.id ? catalog.feeVariant.price : all.find((v) => v.id === item.id)!.price
    return sum + price * item.quantity
  }, 0)
  assert.equal(charged, priced.total)
})

test('the order notes say what is printed where', () => {
  const priced = quote(catalog, {
    productId: 'canopy-tent',
    options: { size: '5x5', frame: 'canopy', sideWalls: 'none', halfWalls: 'none' },
    design: { printedParts: 2, logos: 1 },
  })
  assert.ok(priced.ok)
  const [tent, ...rest] = buildCartAdd(config, priced, 'cfg_test', product).items
  assert.equal(rest.length, 0)
  assert.deepEqual(
    Object.fromEntries(Object.entries(tent.properties).filter(([key]) => !key.startsWith('_'))),
    {
      'Base color': '#F1B241',
      'Front peak': '286 C, logo.png, text “ACME EVENTS”',
      'Left peak': 'text “Hi”',
    },
  )
})
