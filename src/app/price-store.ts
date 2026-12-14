import { create } from 'zustand'
import type { Configuration } from '@/core/types'
import { fetchQuote, type Quote, type QuoteRequest } from '@/services/pricing'
import { useDesign } from './design-store'

type Priced = Extract<Quote, { ok: true }>

export const usePrice = create(() => ({
  status: 'loading' as 'loading' | 'ready' | 'refused' | 'offline',
  /** The last good quote, kept on screen while a newer one loads. */
  quote: null as Priced | null,
  /** Why the price couldn't be worked out, in words for the customer. */
  problem: null as string | null,
}))

/** Only choices and counts leave the browser; prices come back from the server. */
export function priceRequest(config: Configuration): QuoteRequest {
  const layers = Object.values(config.parts).map((part) => part.layers)
  const images = new Set(layers.flat().flatMap((layer) => (layer.type === 'image' ? [layer.assetId] : [])))
  return {
    productId: config.productId,
    options: {
      size: config.options.size,
      frame: config.options.frame,
      sideWalls: config.options.sideWalls,
      halfWalls: config.options.halfWalls,
    },
    design: { printedParts: layers.filter((list) => list.length > 0).length, logos: images.size },
  }
}

const DELAY = 250
let timer: ReturnType<typeof setTimeout> | undefined
let inFlight: AbortController | undefined
let lastKey = ''

function ask(request: QuoteRequest) {
  clearTimeout(timer)
  inFlight?.abort()
  usePrice.setState({ status: 'loading' })
  timer = setTimeout(async () => {
    const controller = (inFlight = new AbortController())
    try {
      const quote = await fetchQuote(request, controller.signal)
      if (quote.ok) usePrice.setState({ status: 'ready', quote, problem: null })
      else usePrice.setState({ status: 'refused', problem: quote.error.message })
    } catch {
      if (controller.signal.aborted) return
      usePrice.setState({ status: 'offline', problem: 'The price couldn’t be loaded. Check your connection and try again.' })
    }
  }, DELAY)
}

/** Keeps the price in step with the design. Moving a layer doesn't change the request, so it doesn't refetch. */
export function watchPrice() {
  const check = () => {
    const request = priceRequest(useDesign.getState().history.present)
    const key = JSON.stringify(request)
    if (key === lastKey) return
    lastKey = key
    ask(request)
  }
  check()
  const stop = useDesign.subscribe(check)
  return () => {
    stop()
    clearTimeout(timer)
    inFlight?.abort()
    lastKey = ''
  }
}

export function retryPrice() {
  ask(priceRequest(useDesign.getState().history.present))
}
