import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Connect, type Plugin } from 'vite'
import { answerPriceRequest } from './server/pricing/http.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), priceApi()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})

// Locally, /api/price is answered here; on Vercel, api/price.ts answers it with the same code.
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
  return {
    name: 'price-api',
    configureServer: (server) => void server.middlewares.use('/api/price', handle),
    configurePreviewServer: (server) => void server.middlewares.use('/api/price', handle),
  }
}
