import { create } from 'zustand'
import { renderDesign } from '@/core/render'
import type { Configuration } from '@/core/types'
import { takeSnapshots } from '@/features/viewer3d/snapshots'
import { canopyTent, SIZES, type SizeId } from '@/products/canopy-tent/definition'
import { summaryFileName } from '@/services/cart'
import { familyFor, imageFor, whenMediaReady } from '@/services/media'
import { fetchQuote } from '@/services/pricing'
import { stampDesign, useDesign } from './design-store'
import { priceRequest } from './price-store'
import { showToast } from './ui-store'

export const useSummary = create(() => ({ making: false }))

const LAYOUT_PX = 1800

/** The flat print sheet with each part's edge drawn, for the production page of the PDF. */
function drawLayout(config: Configuration) {
  const { outlines } = SIZES[config.options.size as SizeId]
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = LAYOUT_PX
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, LAYOUT_PX, LAYOUT_PX)
  renderDesign(ctx, LAYOUT_PX, config, {
    outlines,
    image: (layer) => imageFor(config.assets, layer),
    family: familyFor,
  })
  ctx.strokeStyle = '#6B7280'
  ctx.lineWidth = 2
  for (const { points } of Object.values(outlines)) {
    ctx.beginPath()
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i] * LAYOUT_PX, points[i + 1] * LAYOUT_PX)
    ctx.closePath()
    ctx.stroke()
  }
  return canvas.toDataURL('image/jpeg', 0.92)
}

/** Makes the production summary of the design on screen. A backend would upload it and put its address on the order. */
async function makeSummary() {
  await whenMediaReady(useDesign.getState().history.present)
  // From here to the pictures nothing is awaited, so the data and the pictures are one design.
  const config = stampDesign()
  const snapshots = takeSnapshots()
  if (!snapshots) return null
  const layout = drawLayout(config)

  const quote = await fetchQuote(priceRequest(config), AbortSignal.timeout(8000)).catch(() => null)
  // jsPDF is only downloaded when someone asks for a PDF.
  const { buildSummary } = await import('@/services/pdf')
  const doc = buildSummary({
    product: canopyTent,
    config,
    quote: quote?.ok ? quote : null,
    date: new Date(),
    layout,
    snapshots,
  })
  return { doc, name: summaryFileName(config.id!) }
}

export async function downloadSummary() {
  if (useSummary.getState().making) return
  useSummary.setState({ making: true })
  try {
    const made = await makeSummary()
    if (!made) {
      showToast('The 3D view is still loading', 'The PDF includes pictures of the tent. Try again in a moment.')
      return
    }
    await made.doc.save(made.name, { returnPromise: true })
    showToast('PDF downloaded', made.name)
  } catch {
    showToast('The PDF couldn’t be made', 'Try again. If it keeps failing, reload the page.')
  } finally {
    useSummary.setState({ making: false })
  }
}
