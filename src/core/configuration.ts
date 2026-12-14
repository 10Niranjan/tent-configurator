import type { Configuration, Layer, ProductDefinition } from './types.ts'

export function createConfiguration(product: ProductDefinition): Configuration {
  return {
    version: 1,
    productId: product.id,
    options: Object.fromEntries(product.options.map((o) => [o.id, o.default ?? o.choices[0].value])),
    baseColor: product.baseColor,
    parts: Object.fromEntries(product.parts.map((p) => [p.id, { color: product.baseColor, layers: [] }])),
    assets: {},
  }
}

/**
 * Makes saved data safe to load: anything missing or no longer offered falls back to the
 * default, so an old or hand-edited save can't break the editor. Returns null if it isn't a
 * design for this product at all.
 */
export function restoreConfiguration(product: ProductDefinition, data: unknown): Configuration | null {
  if (!data || typeof data !== 'object') return null
  const saved = data as Partial<Configuration>
  if (saved.version !== 1 || saved.productId !== product.id) return null

  const fresh = createConfiguration(product)
  const options = { ...fresh.options }
  for (const option of product.options) {
    const value = saved.options?.[option.id]
    if (option.choices.some((c) => c.value === value)) options[option.id] = value as string
  }
  const parts = { ...fresh.parts }
  for (const id of Object.keys(parts)) {
    const part = saved.parts?.[id]
    if (part && typeof part.color === 'string' && Array.isArray(part.layers)) parts[id] = part
  }
  return {
    ...fresh,
    id: saved.id,
    options,
    baseColor: typeof saved.baseColor === 'string' ? saved.baseColor : fresh.baseColor,
    parts,
    assets: saved.assets && typeof saved.assets === 'object' ? saved.assets : {},
  }
}

export function findLayer(config: Configuration, layerId: string): { partId: string; layer: Layer; index: number } | null {
  for (const [partId, part] of Object.entries(config.parts)) {
    const index = part.layers.findIndex((l) => l.id === layerId)
    if (index >= 0) return { partId, layer: part.layers[index], index }
  }
  return null
}
