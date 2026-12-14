import type { PartOutline } from './types.ts'

/**
 * A part's box as the customer sees it on the product: upright, x to the right, y down.
 * Layer positions are fractions of this box. On the print image the box is turned by `rotation`.
 */
export interface PartFrame {
  cx: number
  cy: number
  width: number
  height: number
  rotation: number
}

const turn = (x: number, y: number, degrees: number): [number, number] => {
  const r = (degrees * Math.PI) / 180
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  return [x * cos - y * sin, x * sin + y * cos]
}

export function partFrame(outline: PartOutline): PartFrame {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < outline.points.length; i += 2) {
    const [x, y] = turn(outline.points[i], outline.points[i + 1], -outline.up)
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }
  const [cx, cy] = turn((minX + maxX) / 2, (minY + maxY) / 2, outline.up)
  return { cx, cy, width: maxX - minX, height: maxY - minY, rotation: outline.up }
}

/** Part position (0–1 across the upright box) to print image position (0–1). */
export function toImage(frame: PartFrame, x: number, y: number): [number, number] {
  const [dx, dy] = turn((x - 0.5) * frame.width, (y - 0.5) * frame.height, frame.rotation)
  return [frame.cx + dx, frame.cy + dy]
}

/** Print image position (0–1) to part position (0–1 across the upright box). */
export function toPart(frame: PartFrame, u: number, v: number): [number, number] {
  const [dx, dy] = turn(u - frame.cx, v - frame.cy, -frame.rotation)
  return [dx / frame.width + 0.5, dy / frame.height + 0.5]
}

export function insideOutline(points: number[], u: number, v: number) {
  let inside = false
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [points[i], points[i + 1], points[j], points[j + 1]]
    if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Which part covers this spot of the print image, if any. */
export function partAt(outlines: Record<string, PartOutline>, u: number, v: number) {
  for (const [id, outline] of Object.entries(outlines)) {
    if (insideOutline(outline.points, u, v)) return id
  }
  return null
}

/** Area centroid of an outline: sits in the body of a triangle rather than near its long edge. */
export function centroid(points: number[]): [number, number] {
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
