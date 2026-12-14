import type { Catalog, Variant } from './catalog.ts'

/** What the browser sends: choices and counts from the design, never prices. */
export interface QuoteRequest {
  productId: string
  options: { size: string; frame: string; sideWalls: string; halfWalls: string }
  design: { printedParts: number; logos: number }
}

export interface QuoteLine {
  id: string
  label: string
  /** How the amount was worked out, when that isn't obvious from the label. */
  note?: string
  amount: number
  /** The store variant this line is bought as; fee lines use the fee variant in `quantity`. */
  variantId?: number
  quantity?: number
}

export type Quote =
  | { ok: true; currency: string; variantId: number; lines: QuoteLine[]; total: number }
  | { ok: false; error: { code: 'bad-request' | 'unknown-product' | 'unavailable'; message: string } }

const fail = (code: 'bad-request' | 'unknown-product' | 'unavailable', message: string): Quote => ({
  ok: false,
  error: { code, message },
})

const money = (cents: number) => `$${(cents / 100).toLocaleString('en-US')}`
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const findVariant = (variants: Variant[], options: Record<string, string>) =>
  variants.find((v) => Object.entries(v.options).every(([key, value]) => options[key] === value))

export function quote(catalog: Catalog, request: unknown): Quote {
  const problem = checkRequest(request)
  if (problem) return fail('bad-request', problem)
  const { productId, options, design } = request as QuoteRequest

  const product = catalog.products[productId]
  if (!product) return fail('unknown-product', `There's no product called “${productId}”.`)

  for (const rule of catalog.unavailable) {
    const clash = Object.entries(rule.when).every(([key, values]) => values.includes(options[key as keyof typeof options]))
    if (clash) return fail('unavailable', rule.reason)
  }

  const base = findVariant(product.variants, options)
  if (!base) return fail('bad-request', `The ${options.size} tent doesn't come with the “${options.frame}” frame.`)
  const lines: QuoteLine[] = [{ id: 'tent', label: base.title, amount: base.price, variantId: base.id }]

  for (const [key, addOn] of Object.entries(catalog.addOns)) {
    const choice = options[key as keyof typeof options]
    if (choice === 'none') continue
    const wall = findVariant(addOn.variants, { size: options.size, [key]: choice })
    if (!wall) return fail('bad-request', `“${choice}” isn't a ${addOn.title.toLowerCase()} choice.`)
    lines.push({ id: key, label: wall.title, amount: wall.price, variantId: wall.id })
  }

  const { fees, feeVariant } = catalog
  const fee = (amount: number) =>
    amount ? { variantId: feeVariant.id, quantity: amount / feeVariant.price } : {}
  if (design.printedParts > 0) {
    const extra = Math.max(0, design.printedParts - fees.freePrintedParts)
    lines.push({
      id: 'printing',
      label: `Printing on ${plural(design.printedParts, 'part')}`,
      note: extra
        ? `First ${fees.freePrintedParts} included, then ${money(fees.perPrintedPart)} a part`
        : `Up to ${fees.freePrintedParts} parts included`,
      amount: extra * fees.perPrintedPart,
      ...fee(extra * fees.perPrintedPart),
    })
  }
  if (design.logos > 0) {
    const extra = Math.max(0, design.logos - fees.freeLogos)
    lines.push({
      id: 'artwork',
      label: `Artwork setup, ${plural(design.logos, 'image')}`,
      note: extra
        ? `First ${plural(fees.freeLogos, 'image')} included, then ${money(fees.perLogo)} an image`
        : `${plural(fees.freeLogos, 'image')} included`,
      amount: extra * fees.perLogo,
      ...fee(extra * fees.perLogo),
    })
  }

  return {
    ok: true,
    currency: catalog.currency,
    variantId: base.id,
    lines,
    total: lines.reduce((sum, line) => sum + line.amount, 0),
  }
}

// The request comes from the open internet, so every field is checked before it's used.
function checkRequest(request: unknown): string | null {
  if (typeof request !== 'object' || request === null) return 'Send a JSON object.'
  const { productId, options, design } = request as Record<string, unknown>
  if (typeof productId !== 'string') return '“productId” must be a string.'
  if (typeof options !== 'object' || options === null) return '“options” must be an object.'
  for (const key of ['size', 'frame', 'sideWalls', 'halfWalls']) {
    if (typeof (options as Record<string, unknown>)[key] !== 'string') return `“options.${key}” must be a string.`
  }
  if (typeof design !== 'object' || design === null) return '“design” must be an object.'
  for (const key of ['printedParts', 'logos']) {
    const n = (design as Record<string, unknown>)[key]
    if (!Number.isInteger(n) || (n as number) < 0 || (n as number) > 1000) {
      return `“design.${key}” must be a whole number from 0 to 1000.`
    }
  }
  return null
}

/** The choices a store variant stands for, so a shop page can open the designer on the variant it shows. */
export function variantOptions(catalog: Catalog, variantId: number) {
  for (const [productId, product] of Object.entries(catalog.products)) {
    const found = product.variants.find((v) => v.id === variantId)
    if (found) return { productId, options: found.options }
  }
  return null
}
