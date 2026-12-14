// Mock store data, shaped like what the Shopify Admin API returns: products with variants, prices
// in cents and numeric variant ids. Swapping in the real store only replaces this file's source.

export interface Variant {
  id: number
  sku: string
  title: string
  price: number
  options: Record<string, string>
}

export interface Catalog {
  currency: string
  products: Record<string, { title: string; variants: Variant[] }>
  addOns: Record<string, { title: string; variants: Variant[] }>
  /**
   * Shopify can't take a price from the browser, so printing and artwork fees are bought as this
   * $1 variant in the right quantity (the usual "fee product" pattern).
   */
  feeVariant: Variant
  fees: {
    freePrintedParts: number
    perPrintedPart: number
    freeLogos: number
    perLogo: number
  }
  /** Option pairs the workshop can't make together. */
  unavailable: { when: Record<string, string[]>; reason: string }[]
}

const SIZES = [
  { id: '5x5', label: '5 × 5 ft', factor: 0.6 },
  { id: '6.5x6.5', label: '6.5 × 6.5 ft', factor: 0.7 },
  { id: '8x8', label: '8 × 8 ft', factor: 0.85 },
]

const FRAMES = [
  { id: 'standard', label: 'Steel frame', prices: [519, 599, 729] },
  { id: 'canopy', label: 'Canopy only', prices: [339, 389, 469] },
  { id: 'light-up', label: 'Light-up frame', prices: [749, 879, 1059] },
]

// Reference prices for the 10 × 10 ft tent; smaller tents pay the size's share of them.
const SIDE_WALLS = [
  { id: '1-single', label: '1 side wall, printed one side', price: 196 },
  { id: '3-single', label: '3 side walls, printed one side', price: 586 },
  { id: '1-double', label: '1 side wall, printed both sides', price: 316 },
  { id: '3-double', label: '3 side walls, printed both sides', price: 946 },
]
const HALF_WALLS = [
  { id: 'single', label: 'Half walls (pair), printed one side', price: 340 },
  { id: 'double', label: 'Half walls (pair), printed both sides', price: 436 },
]

const dollars = (n: number) => Math.round(n) * 100

let nextId = 44_810_000_001
const variant = (sku: string, title: string, price: number, options: Record<string, string>): Variant => ({
  id: nextId++,
  sku,
  title,
  price,
  options,
})

const sku = (...parts: string[]) => parts.join('-').toUpperCase().replaceAll('.', '')

export const catalog: Catalog = {
  currency: 'USD',
  products: {
    'canopy-tent': {
      title: 'Custom printed canopy tent',
      variants: SIZES.flatMap((size, i) =>
        FRAMES.map((frame) =>
          variant(sku('ct', size.id, frame.id), `${size.label}, ${frame.label.toLowerCase()}`, dollars(frame.prices[i]), {
            size: size.id,
            frame: frame.id,
          }),
        ),
      ),
    },
  },
  addOns: {
    sideWalls: {
      title: 'Side walls',
      variants: SIZES.flatMap((size) =>
        SIDE_WALLS.map((wall) =>
          variant(sku('sw', size.id, wall.id), wall.label, dollars(wall.price * size.factor), {
            size: size.id,
            sideWalls: wall.id,
          }),
        ),
      ),
    },
    halfWalls: {
      title: 'Half walls',
      variants: SIZES.flatMap((size) =>
        HALF_WALLS.map((wall) =>
          variant(sku('hw', size.id, wall.id), wall.label, dollars(wall.price * size.factor), {
            size: size.id,
            halfWalls: wall.id,
          }),
        ),
      ),
    },
  },
  feeVariant: variant('ct-fee', 'Customization fee', 100, {}),
  fees: { freePrintedParts: 2, perPrintedPart: 1500, freeLogos: 1, perLogo: 1000 },
  unavailable: [
    {
      when: { sideWalls: ['3-single', '3-double'], halfWalls: ['single', 'double'] },
      reason: 'Half walls need two open sides, so they can’t go with 3 side walls.',
    },
  ],
}
