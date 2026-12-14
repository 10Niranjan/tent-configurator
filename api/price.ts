import { answerPriceRequest } from '../server/pricing/http.ts'

export async function POST(request: Request) {
  const { status, json } = answerPriceRequest(await request.text())
  return Response.json(json, { status, headers: { 'cache-control': 'no-store' } })
}
