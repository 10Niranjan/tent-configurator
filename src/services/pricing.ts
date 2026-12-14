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

/** The options a store variant stands for, or null when the store doesn't know the id. */
export async function fetchVariant(id: number): Promise<{ productId: string; options: Record<string, string> } | null> {
  try {
    const response = await fetch(`/api/variant?id=${id}`)
    const body = (await response.json()) as { ok?: boolean; productId: string; options: Record<string, string> } | null
    return body?.ok ? { productId: body.productId, options: body.options } : null
  } catch {
    return null
  }
}
