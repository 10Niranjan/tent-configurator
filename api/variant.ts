import { answerVariantRequest } from '../server/pricing/http.ts'

export function GET(request: Request) {
  const { status, json } = answerVariantRequest(new URL(request.url).searchParams.get('id'))
  return Response.json(json, { status })
}
