import type { Quote, QuoteRequest } from '../../server/pricing/engine.ts'

export type { Quote, QuoteLine, QuoteRequest } from '../../server/pricing/engine.ts'

/** Asks the price API. Throws only when there's no usable answer (offline, server down). */
export async function fetchQuote(request: QuoteRequest, signal: AbortSignal): Promise<Quote> {
  const response = await fetch('/api/price', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  })
  const body = await response.json().catch(() => null)
  if (body && typeof body === 'object' && 'ok' in body) return body as Quote
  throw new Error(`The price server answered ${response.status}.`)
}
