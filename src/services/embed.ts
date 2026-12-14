// Talking to the shop page when the designer runs inside its iframe. Messages only ever go to the
// origin the shop named in the URL, never to "*", and only messages from that origin are read.

const SOURCE = 'canopy-configurator'

export interface ShopSettings {
  productId: string | null
  size: string | null
  variantId: number | null
  /** The shop page's origin, when the designer is embedded by one. */
  parentOrigin: string | null
}

/** Accepts a bare origin such as https://shop.example.com, nothing with a path or another scheme. */
function cleanOrigin(value: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return value.replace(/\/$/, '') === url.origin ? url.origin : null
  } catch {
    return null
  }
}

export function readShopSettings(search = location.search): ShopSettings {
  const params = new URLSearchParams(search)
  const variant = Number(params.get('variant_id'))
  const parentOrigin = cleanOrigin(params.get('parent_origin'))
  return {
    productId: params.get('product'),
    size: params.get('size'),
    variantId: Number.isSafeInteger(variant) && variant > 0 ? variant : null,
    parentOrigin: parentOrigin && window.parent !== window ? parentOrigin : null,
  }
}

const settings = readShopSettings()
export const shopSettings = settings
export const embedded = settings.parentOrigin !== null

export type ToShop =
  | { type: 'ready'; productId: string; size: string; variantId: number | null }
  | { type: 'price-changed'; total: number; currency: string; variantId: number }
  | { type: 'add-to-cart'; configId: string; items: unknown[] }
  | { type: 'close' }

export type FromShop = { type: 'cart-result'; configId: string; ok: boolean; message?: string }

export function tellShop(message: ToShop) {
  if (!settings.parentOrigin) return
  window.parent.postMessage({ source: SOURCE, ...message }, settings.parentOrigin)
}

export function listenToShop(handle: (message: FromShop) => void) {
  const onMessage = (event: MessageEvent) => {
    if (event.origin !== settings.parentOrigin || event.source !== window.parent) return
    const data = event.data
    if (data?.source !== SOURCE || data.type !== 'cart-result' || typeof data.configId !== 'string') return
    handle({ type: 'cart-result', configId: data.configId, ok: data.ok === true, message: typeof data.message === 'string' ? data.message : undefined })
  }
  addEventListener('message', onMessage)
  return () => removeEventListener('message', onMessage)
}
