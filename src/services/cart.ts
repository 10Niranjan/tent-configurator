import { pantoneName } from '../core/color.ts'
import type { Configuration, ProductDefinition } from '../core/types.ts'
import type { Quote } from './pricing.ts'

/** One line of Shopify's AJAX Cart API request: POST /cart/add.js with { items }. */
export interface CartItem {
  id: number
  quantity: number
  /** Shown to the customer in the cart and on the order, except keys that start with "_". */
  properties: Record<string, string>
}

export interface CartAdd {
  items: CartItem[]
}

type Priced = Extract<Quote, { ok: true }>

/** Also the end of the order's PDF address, so a downloaded file can be matched to its order. */
export const summaryFileName = (designId: string) => `tent-config-${designId}.pdf`

const colorName = (hex: string, product: ProductDefinition) =>
  hex.toUpperCase() === '#FFFFFF' ? 'White' : (pantoneName(hex, product.pantone) ?? hex.toUpperCase())

const clip = (text: string, max = 40) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** Readable order notes: what's printed where, for whoever packs and prints the order. */
export function designSummary(config: Configuration, product: ProductDefinition): Record<string, string> {
  const notes: Record<string, string> = { 'Base color': colorName(config.baseColor, product) }
  for (const part of product.parts) {
    const { color, layers } = config.parts[part.id]
    const items = layers.map((layer) =>
      layer.type === 'image'
        ? (config.assets[layer.assetId]?.name ?? 'image')
        : `text “${clip(layer.text.replaceAll('\n', ' '))}”`,
    )
    if (color !== config.baseColor) items.unshift(colorName(color, product))
    if (items.length) notes[part.label] = items.join(', ')
  }
  return notes
}

/**
 * The cart request for one design. The tent variant carries the design notes; walls are their own
 * products; printing and artwork fees are the fee variant bought in the quoted quantity. Every
 * line shares the design id so the order can be matched back to the saved design.
 */
export function buildCartAdd(config: Configuration, quote: Priced, configId: string, product: ProductDefinition): CartAdd {
  const shared = { _config_id: configId }
  const items: CartItem[] = [
    {
      id: quote.variantId,
      quantity: 1,
      properties: {
        ...designSummary(config, product),
        ...shared,
        // Placeholder until finished designs are uploaded to file storage.
        _pdf_url: `https://designs.example.com/${summaryFileName(configId)}`,
      },
    },
  ]
  let fee: CartItem | null = null
  for (const line of quote.lines) {
    if (!line.variantId || line.variantId === quote.variantId) continue
    if (line.quantity) {
      fee ??= { id: line.variantId, quantity: 0, properties: { ...shared, For: 'Printing and artwork setup' } }
      fee.quantity += line.quantity
    } else {
      items.push({ id: line.variantId, quantity: 1, properties: { ...shared } })
    }
  }
  if (fee) items.push(fee)
  return { items }
}
