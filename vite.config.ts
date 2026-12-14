import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Connect, type Plugin } from 'vite'
import { answerPriceRequest, answerVariantRequest } from './server/pricing/http.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), priceApi()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})

// Locally, /api/price and /api/variant are answered here; on Vercel, the files in api/ answer them
// with the same code.
function priceApi(): Plugin {
  const handle: Connect.NextHandleFunction = (req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(405, { allow: 'POST' }).end()
      return
    }
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      const { status, json } = answerPriceRequest(body)
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(json))
    })
  }
  const variant: Connect.NextHandleFunction = (req, res) => {
    const { status, json } = answerVariantRequest(new URL(req.url ?? '', 'http://x').searchParams.get('id'))
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(json))
  }
  const mount = (server: { middlewares: Connect.Server }) => {
    server.middlewares.use('/api/price', handle)
    server.middlewares.use('/api/variant', variant)
  }
  return { name: 'price-api', configureServer: mount, configurePreviewServer: mount }
}
