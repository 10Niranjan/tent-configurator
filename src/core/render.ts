import { partFrame, toImage, type PartFrame } from './geometry.ts'
import type { Configuration, ImageLayer, Layer, PartOutline, TextLayer } from './types.ts'

/**
 * Everything renderDesign needs besides the design itself. Loading images and fonts is the
 * caller's job; this only draws what's ready.
 */
export interface RenderSources {
  outlines: Record<string, PartOutline>
  /** The loaded image for a layer, 'missing' when its file wasn't kept, undefined while loading. */
  image: (layer: ImageLayer) => HTMLImageElement | 'missing' | undefined
  /** CSS font family for a font name stored on a text layer. */
  family: (font: string) => string
  /** Paint the gaps between parts in the base colour, as on the printed fabric. */
  gaps?: boolean
}

const LINE_HEIGHT = 1.15
let measurer: CanvasRenderingContext2D | null = null

export function textFont(layer: TextLayer, px: number, family: string) {
  return `${layer.italic ? 'italic ' : ''}${layer.bold ? 700 : 400} ${px}px "${family}"`
}

function textBlock(layer: TextLayer, px: number, family: string, ctx?: CanvasRenderingContext2D) {
  const c = ctx ?? (measurer ??= document.createElement('canvas').getContext('2d')!)
  c.font = textFont(layer, px, family)
  const lines = layer.text.split('\n')
  const width = Math.max(1, ...lines.map((line) => c.measureText(line).width))
  return { lines, width, height: lines.length * px * LINE_HEIGHT }
}

/**
 * A layer's box in print pixels before rotation. Image width and text size are fractions of
 * the part's upright box, so the same design fits every tent size.
 */
export function layerSize(layer: Layer, frame: PartFrame, size: number, sources: RenderSources): [number, number] {
  if (layer.type === 'text') {
    const block = textBlock(layer, layer.size * frame.height * size, sources.family(layer.font))
    return [block.width, block.height]
  }
  const width = layer.width * frame.width * size
  const image = sources.image(layer)
  const ratio = image && image !== 'missing' && image.naturalWidth ? image.naturalHeight / image.naturalWidth : 1
  return [width, width * ratio]
}

/** Draws the print sheet, `size` pixels square, with ctx's origin at its top-left corner. */
export function renderDesign(ctx: CanvasRenderingContext2D, size: number, config: Configuration, sources: RenderSources) {
  if (sources.gaps) {
    ctx.fillStyle = config.baseColor
    ctx.fillRect(0, 0, size, size)
  }
  for (const [partId, outline] of Object.entries(sources.outlines)) {
    const part = config.parts[partId]
    if (!part) continue
    const path = new Path2D()
    for (let i = 0; i < outline.points.length; i += 2) path.lineTo(outline.points[i] * size, outline.points[i + 1] * size)
    path.closePath()

    ctx.save()
    ctx.fillStyle = part.color
    ctx.fill(path)
    ctx.clip(path)
    const frame = partFrame(outline)
    for (const layer of part.layers) drawLayer(ctx, layer, frame, size, sources)
    ctx.restore()
  }
}

function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, frame: PartFrame, size: number, sources: RenderSources) {
  const [u, v] = toImage(frame, layer.x, layer.y)
  ctx.save()
  ctx.translate(u * size, v * size)
  ctx.rotate(((frame.rotation + layer.rotation) * Math.PI) / 180)

  if (layer.type === 'text') {
    const px = layer.size * frame.height * size
    const block = textBlock(layer, px, sources.family(layer.font), ctx)
    ctx.fillStyle = layer.color
    ctx.textBaseline = 'middle'
    ctx.textAlign = layer.align
    const x = layer.align === 'left' ? -block.width / 2 : layer.align === 'right' ? block.width / 2 : 0
    block.lines.forEach((line, i) => ctx.fillText(line, x, -block.height / 2 + px * LINE_HEIGHT * (i + 0.5)))
  } else {
    const image = sources.image(layer)
    const [w, h] = layerSize(layer, frame, size, sources)
    if (image === 'missing') {
      // The file didn't fit in browser storage. Mark the spot so it's clear what to upload again.
      ctx.fillStyle = 'rgb(255 255 255 / 0.6)'
      ctx.fillRect(-w / 2, -h / 2, w, h)
      ctx.strokeStyle = '#1E2A3B'
      ctx.lineWidth = Math.max(1, size / 1000)
      ctx.strokeRect(-w / 2, -h / 2, w, h)
      ctx.beginPath()
      ctx.moveTo(-w / 2, -h / 2)
      ctx.lineTo(w / 2, h / 2)
      ctx.moveTo(w / 2, -h / 2)
      ctx.lineTo(-w / 2, h / 2)
      ctx.stroke()
    } else if (image) {
      ctx.drawImage(image, -w / 2, -h / 2, w, h)
    }
  }
  ctx.restore()
}
