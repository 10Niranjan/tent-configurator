import type { PartDef, PartOutline } from '@/core/types'

const SIZE = 2048
const GRID = SIZE / 32
// One hue per part, so a panel landing in the wrong place is obvious from any angle.
const COLORS = ['#D9534F', '#3E7CC9', '#4DA167', '#D9A93A', '#B86ACB', '#3FA7A3', '#E07B39', '#7D8793']

/**
 * The print image Debug mode puts on the fabric: every part filled in its own colour, a grid to
 * show stretching, and the part's name turned so it should read upright on the 3D tent.
 */
export function drawPartMap(parts: PartDef[], outlines: Record<string, PartOutline>) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#3A3F47'
  ctx.fillRect(0, 0, SIZE, SIZE)

  parts.forEach((part, i) => {
    const outline = outlines[part.id]
    if (!outline) return
    const path = new Path2D()
    for (let p = 0; p < outline.points.length; p += 2) {
      path.lineTo(outline.points[p] * SIZE, outline.points[p + 1] * SIZE)
    }
    path.closePath()

    ctx.save()
    ctx.clip(path)
    ctx.fillStyle = COLORS[i % COLORS.length]
    ctx.fillRect(0, 0, SIZE, SIZE)
    ctx.strokeStyle = 'rgb(255 255 255 / 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let g = GRID; g < SIZE; g += GRID) {
      ctx.moveTo(g, 0)
      ctx.lineTo(g, SIZE)
      ctx.moveTo(0, g)
      ctx.lineTo(SIZE, g)
    }
    ctx.stroke()
    ctx.restore()

    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 4
    ctx.stroke(path)

    const [cx, cy] = centroid(outline.points)
    ctx.save()
    ctx.translate(cx * SIZE, cy * SIZE)
    ctx.rotate((outline.up * Math.PI) / 180)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 ${part.group === 'valance' ? 64 : 80}px "Archivo Variable", sans-serif`
    ctx.fillText(part.label, 0, 0)
    ctx.restore()
  })
  return canvas
}

// Area centroid, so the label sits in the body of a triangle rather than near its long edge.
function centroid(points: number[]) {
  let a = 0
  let x = 0
  let y = 0
  for (let i = 0; i < points.length; i += 2) {
    const j = (i + 2) % points.length
    const cross = points[i] * points[j + 1] - points[j] * points[i + 1]
    a += cross
    x += (points[i] + points[j]) * cross
    y += (points[i + 1] + points[j + 1]) * cross
  }
  return [x / (3 * a), y / (3 * a)]
}
