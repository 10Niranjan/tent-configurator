import { create } from 'zustand'
import { canopyTent, SIZES } from '@/products/canopy-tent/definition'
import { buildCartAdd, type CartAdd } from '@/services/cart'
import { embedded, listenToShop, shopSettings, tellShop, type FromShop } from '@/services/embed'
import { fetchVariant, type Quote } from '@/services/pricing'
import { adjust, saveNow, stampDesign, useDesign } from './design-store'
import { usePrice } from './price-store'
import { showToast } from './ui-store'

type Priced = Extract<Quote, { ok: true }>

export const useCheckout = create(() => ({
  status: 'idle' as 'idle' | 'adding' | 'added',
  /** On its own (not in a shop), the request that would have gone to Shopify, shown in a drawer. */
  preview: null as { request: CartAdd; quote: Priced } | null,
  previewOpen: false,
}))

export const openCartPreview = (open = true) => useCheckout.setState({ previewOpen: open })

const money = (cents: number, currency: string) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency, maximumFractionDigits: 0 })

let applied: Promise<void> | null = null

// The shop's choices aren't an edit to undo, but a design that changes size is no longer the same design.
const preset = (options: Record<string, string>) =>
  adjust((config) =>
    Object.entries(options).every(([key, value]) => config.options[key] === value)
      ? config
      : { ...config, id: undefined, options: { ...config.options, ...options } },
  )

/** The shop page opens the designer on the product, size or variant its customer picked. */
function applyShopSettings() {
  applied ??= (async () => {
    const { productId, size, variantId } = shopSettings
    if (productId && productId !== canopyTent.id) {
      showToast(`This designer makes the canopy tent, not “${productId}”.`, 'The canopy tent is open instead.')
    }
    if (size && size in SIZES) preset({ size })
    if (!variantId) return
    const found = await fetchVariant(variantId)
    if (found?.productId === canopyTent.id) preset(found.options)
    else showToast('The shop’s size and frame weren’t recognized.', 'Choose them in the order panel.')
  })().then(() => {
    const { options } = useDesign.getState().history.present
    tellShop({ type: 'ready', productId: canopyTent.id, size: options.size, variantId: usePrice.getState().quote?.variantId ?? null })
  })
  return applied
}

const pending = new Map<string, (result: FromShop) => void>()

/** Sends the shop page what it needs to know, and starts over after a change to an added design. */
export function watchShop() {
  void applyShopSettings()
  const stops = [
    usePrice.subscribe((state, previous) => {
      if (state.status === 'ready' && state.quote && state.quote !== previous.quote) {
        tellShop({ type: 'price-changed', total: state.quote.total, currency: state.quote.currency, variantId: state.quote.variantId })
      }
    }),
    // Once the design changes, what's in the cart is the old design; the next add is a new order.
    useDesign.subscribe((state, previous) => {
      if (state.history.present !== previous.history.present && useCheckout.getState().status === 'added') {
        useCheckout.setState({ status: 'idle' })
      }
    }),
    listenToShop((message) => pending.get(message.configId)?.(message)),
  ]
  return () => stops.forEach((stop) => stop())
}

const SHOP_TIMEOUT = 15_000

function askShop(configId: string, request: CartAdd) {
  return new Promise<FromShop>((resolve) => {
    const done = (result: FromShop) => {
      clearTimeout(timer)
      pending.delete(configId)
      resolve(result)
    }
    const timer = setTimeout(
      () => done({ type: 'cart-result', configId, ok: false, message: 'The shop didn’t answer. Try again in a moment.' }),
      SHOP_TIMEOUT,
    )
    pending.set(configId, done)
    tellShop({ type: 'add-to-cart', configId, items: request.items })
  })
}

export async function addToCart() {
  const { status, quote } = usePrice.getState()
  if (status !== 'ready' || !quote || useCheckout.getState().status === 'adding') return

  // Each add is its own order line, so it gets its own id; the saved design carries the latest.
  const config = stampDesign(true)
  const configId = config.id!
  const request = buildCartAdd(config, quote, configId, canopyTent)
  const summary = `${SIZES[config.options.size as keyof typeof SIZES].label} canopy, ${money(quote.total, quote.currency)}`

  if (!embedded) {
    useCheckout.setState({ status: 'added', preview: { request, quote } })
    // The drawer is the confirmation here; it waits for the ticket stub to fall first.
    setTimeout(openCartPreview, 900)
    return
  }

  useCheckout.setState({ status: 'adding' })
  const result = await askShop(configId, request)
  if (result.ok) {
    useCheckout.setState({ status: 'added' })
    showToast('Added to cart', summary)
  } else {
    useCheckout.setState({ status: 'idle' })
    showToast('It wasn’t added to the cart', result.message ?? 'The shop couldn’t add it. Try again.')
  }
}

/** Save, and inside a shop, hand back to the shop page. */
export function saveAndClose() {
  const saved = saveNow()
  if (embedded) {
    tellShop({ type: 'close' })
    return
  }
  if (saved === 'saved') showToast('Design saved in this browser', 'It opens again here, even after a refresh.')
  else if (saved === 'saved-without-images') showToast('Saved without the images', 'They were too big for this browser; upload them again after a refresh.')
  else showToast("This browser isn't saving your design", 'It may be in private mode. Keep this tab open until you add it to the cart.')
}
