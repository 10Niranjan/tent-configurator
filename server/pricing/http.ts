import { catalog } from './catalog.ts'
import { quote } from './engine.ts'

/** The one place a price request is answered; the dev server and the Vercel function both call it. */
export function answerPriceRequest(body: string): { status: number; json: unknown } {
  // A real request is a few hundred bytes.
  if (body.length > 10_000) {
    return { status: 413, json: { ok: false, error: { code: 'bad-request', message: 'The request is too large.' } } }
  }
  let request: unknown
  try {
    request = JSON.parse(body)
  } catch {
    return { status: 400, json: { ok: false, error: { code: 'bad-request', message: 'The request body isn’t valid JSON.' } } }
  }
  const result = quote(catalog, request)
  if (result.ok) return { status: 200, json: result }
  return { status: result.error.code === 'unavailable' ? 422 : 400, json: result }
}
