import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalog } from './catalog.ts'
import { quote, variantOptions, type QuoteRequest } from './engine.ts'
import { answerPriceRequest, answerVariantRequest } from './http.ts'

const request = (changes: Partial<QuoteRequest['options']> = {}, design = { printedParts: 0, logos: 0 }): QuoteRequest => ({
  productId: 'canopy-tent',
  options: { size: '8x8', frame: 'standard', sideWalls: 'none', halfWalls: 'none', ...changes },
  design,
})

test('a plain tent is the base variant price', () => {
  const q = quote(catalog, request())
  assert.ok(q.ok)
  assert.equal(q.total, 72900)
  assert.equal(q.lines.length, 1)
  assert.equal(q.variantId, q.lines[0].variantId)
})

test('every size and frame has its own variant', () => {
  const ids = new Set<number>()
  for (const size of ['5x5', '6.5x6.5', '8x8']) {
    for (const frame of ['standard', 'canopy', 'light-up']) {
      const q = quote(catalog, request({ size, frame }))
      assert.ok(q.ok, `${size} ${frame}`)
      ids.add(q.variantId)
    }
  }
  assert.equal(ids.size, 9)
})

test('walls are priced for the size', () => {
  const q = quote(catalog, request({ size: '5x5', sideWalls: '1-single', halfWalls: 'double' }))
  assert.ok(q.ok)
  // 196 × 0.6 = 117.6 and 436 × 0.6 = 261.6, rounded to whole dollars
  assert.deepEqual(
    q.lines.map((l) => l.amount),
    [51900, 11800, 26200],
  )
  assert.equal(q.total, 51900 + 11800 + 26200)
})

test('printing and artwork fees start after the free allowance', () => {
  const free = quote(catalog, request({}, { printedParts: 2, logos: 1 }))
  assert.ok(free.ok)
  assert.equal(free.total, 72900)
  assert.equal(free.lines.length, 3)

  const paid = quote(catalog, request({}, { printedParts: 5, logos: 3 }))
  assert.ok(paid.ok)
  assert.equal(paid.total, 72900 + 3 * 1500 + 2 * 1000)
})

test('3 side walls with half walls is refused', () => {
  const q = quote(catalog, request({ sideWalls: '3-double', halfWalls: 'single' }))
  assert.equal(q.ok, false)
  assert.equal(!q.ok && q.error.code, 'unavailable')
  assert.equal(quote(catalog, request({ sideWalls: '1-double', halfWalls: 'single' })).ok, true)
})

test('bad requests are refused, not priced', () => {
  const bad = [
    null,
    'tent',
    { ...request(), productId: 'chair' },
    { ...request(), options: { size: '8x8' } },
    request({ frame: 'gold' }),
    request({ sideWalls: '7-single' }),
    request({}, { printedParts: -1, logos: 0 }),
    request({}, { printedParts: 1.5, logos: 0 }),
    { ...request(), design: { printedParts: 1, logos: 0, price: 0 }, total: 1 },
  ]
  const results = bad.map((body) => quote(catalog, body))
  assert.deepEqual(
    results.map((r) => r.ok),
    [false, false, false, false, false, false, false, false, true],
  )
  // Extra fields such as a price sent from the browser are ignored.
  const sneaky = results[8]
  assert.ok(sneaky.ok)
  assert.equal(sneaky.total, 72900)
})

test('the HTTP answer uses the right status codes', () => {
  assert.equal(answerPriceRequest('{').status, 400)
  assert.equal(answerPriceRequest(JSON.stringify(request())).status, 200)
  assert.equal(answerPriceRequest(JSON.stringify(request({ sideWalls: '3-single', halfWalls: 'double' }))).status, 422)
})

test('fees are bought as the $1 fee variant in the right quantity', () => {
  const q = quote(catalog, request({}, { printedParts: 5, logos: 3 }))
  assert.ok(q.ok)
  const fees = q.lines.filter((l) => l.variantId === catalog.feeVariant.id)
  assert.deepEqual(
    fees.map((l) => l.quantity),
    [45, 20],
  )
  const free = quote(catalog, request({}, { printedParts: 1, logos: 1 }))
  assert.ok(free.ok)
  assert.equal(free.lines.filter((l) => l.variantId === catalog.feeVariant.id).length, 0)
})

test('a variant id turns back into its options', () => {
  const q = quote(catalog, request({ size: '6.5x6.5', frame: 'canopy' }))
  assert.ok(q.ok)
  assert.deepEqual(variantOptions(catalog, q.variantId), {
    productId: 'canopy-tent',
    options: { size: '6.5x6.5', frame: 'canopy' },
  })
  assert.equal(variantOptions(catalog, catalog.feeVariant.id), null)
  assert.equal(answerVariantRequest('abc').status, 404)
  assert.equal(answerVariantRequest(String(q.variantId)).status, 200)
})
