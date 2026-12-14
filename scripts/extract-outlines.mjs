// Reads the fabric of each tent model and writes the outline of every printable part on the
// print image to src/products/canopy-tent/outlines.ts.
//
//   npm run outlines
//
// The fabric is split into islands in UV space (triangles joined by a shared UV edge). Each
// model has exactly eight: four roof panels and four valances. An island's average normal says
// which it is (a roof panel leans up, a valance is upright) and which side of the tent it faces.

import { writeFileSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

const MODELS = { '5x5': 'tent-5x5', '6.5x6.5': 'tent-6.5x6.5', '8x8': 'tent-8x8' }
const OUT = 'src/products/canopy-tent/outlines.ts'
// The print image is 2048 px square. Outlines may stray up to 1.5 px from the painted edge.
const RES = 2048
const TOLERANCE = 1.5 / RES

await MeshoptDecoder.ready
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })

const sub = (a, b) => a.map((v, i) => v - b[i])
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => a.map((v) => v / (Math.hypot(...a) || 1))

const result = {}

for (const [size, file] of Object.entries(MODELS)) {
  const doc = await io.read(`public/models/${file}.glb`)
  const node = doc.getRoot().listNodes().find((n) => n.getName() === 'fabric')
  const prim = node?.getMesh()?.listPrimitives().find((p) => p.getMaterial()?.getName() === 'fabric_Mat')
  if (!prim) throw new Error(`${file}: no fabric node with a fabric_Mat primitive`)

  const m = node.getWorldMatrix()
  const pos = prim.getAttribute('POSITION')
  const uvs = prim.getAttribute('TEXCOORD_0')
  const idx = prim.getIndices()
  const world = (i) => {
    const [x, y, z] = pos.getElement(i, [])
    return [0, 1, 2].map((r) => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12])
  }
  const uv = (i) => uvs.getElement(i, [])
  // Vertices are split along seams, so UV edges are matched by value, not by index.
  const key = (i) => uv(i).map((v) => Math.round(v * 65535)).join(',')

  const tris = []
  for (let t = 0; t < idx.getCount(); t += 3) tris.push([0, 1, 2].map((k) => idx.getScalar(t + k)))

  const parent = tris.map((_, i) => i)
  const root = (x) => (parent[x] === x ? x : (parent[x] = root(parent[x])))
  const firstUse = new Map()
  tris.forEach((tri, ti) => {
    for (let k = 0; k < 3; k++) {
      const a = key(tri[k])
      const b = key(tri[(k + 1) % 3])
      const edge = a < b ? `${a}|${b}` : `${b}|${a}`
      if (firstUse.has(edge)) parent[root(ti)] = root(firstUse.get(edge))
      else firstUse.set(edge, ti)
    }
  })

  const islands = new Map()
  tris.forEach((tri, ti) => {
    const r = root(ti)
    if (!islands.has(r)) islands.set(r, [])
    islands.get(r).push(tri)
  })
  if (islands.size !== 8) throw new Error(`${file}: expected 8 fabric islands, found ${islands.size}`)

  result[size] = {}
  for (const island of islands.values()) {
    const part = describe(island, world, uv)
    if (result[size][part.id]) throw new Error(`${file}: two islands classified as ${part.id}`)
    result[size][part.id] = { up: part.up, points: part.points }
    console.log(size.padEnd(8), part.id.padEnd(14), `up ${String(part.up).padStart(4)}°`, `${part.points.length / 2} points`)
  }
}

function describe(island, world, uv) {
  // Area-weighted normal, plus the least-squares map from UV to world (how far a step in u
  // or v moves across the fabric), used below to find which way is up on the print image.
  const normal = [0, 0, 0]
  let JtJ = [0, 0, 0]
  const Jt = [
    [0, 0, 0],
    [0, 0, 0],
  ]
  for (const [a, b, c] of island) {
    const e1 = sub(world(b), world(a))
    const e2 = sub(world(c), world(a))
    cross(e1, e2).forEach((v, i) => (normal[i] += v))
    const [du1, dv1] = sub(uv(b), uv(a))
    const [du2, dv2] = sub(uv(c), uv(a))
    const det = du1 * dv2 - du2 * dv1
    if (Math.abs(det) < 1e-12) continue
    const T = e1.map((v, i) => (v * dv2 - e2[i] * dv1) / det)
    const B = e2.map((v, i) => (v * du1 - e1[i] * du2) / det)
    const w = Math.abs(det)
    JtJ = [JtJ[0] + w * dot(T, T), JtJ[1] + w * dot(T, B), JtJ[2] + w * dot(B, B)]
    for (let i = 0; i < 3; i++) {
      Jt[0][i] += w * T[i]
      Jt[1][i] += w * B[i]
    }
  }
  const n = norm(normal)
  const kind = Math.abs(n[1]) < 0.35 ? 'valance' : 'peak'
  const side =
    Math.abs(n[0]) > Math.abs(n[2]) ? (n[0] > 0 ? 'right' : 'left') : n[2] > 0 ? 'front' : 'back'

  // World up laid onto the fabric: straight up a valance, up the slope of a roof panel.
  const upWorld = norm(sub([0, 1, 0], n.map((v) => v * n[1])))
  // Right as seen by someone standing outside, facing that side of the tent.
  const rightWorld = norm(cross(upWorld, n))
  const toImage = (w) => {
    const bu = dot(Jt[0], w)
    const bv = dot(Jt[1], w)
    const det = JtJ[0] * JtJ[2] - JtJ[1] * JtJ[1]
    return [(JtJ[2] * bu - JtJ[1] * bv) / det, (JtJ[0] * bv - JtJ[1] * bu) / det]
  }
  const up = toImage(upWorld)
  const right = toImage(rightWorld)
  // Image y points down, so readable text has right × up < 0. Mirrored print would be a bug.
  if (right[0] * up[1] - right[1] * up[0] > 0) throw new Error(`${kind} ${side}: the print is mirrored`)
  // Clockwise degrees that turn upright text so its top points up the fabric. The layout is
  // square to the image, so anything more than a few degrees off a right angle is a bad model.
  const angle = (Math.atan2(up[0], -up[1]) * 180) / Math.PI
  const snapped = Math.round(angle / 90) * 90
  if (Math.abs(angle - snapped) > 5) throw new Error(`${kind} ${side}: up is ${angle.toFixed(1)}°, not square to the image`)

  return { id: `${side}_${kind}`, up: snapped === -180 ? 180 : snapped + 0, points: outline(island, uv) }
}

// The fabric has doubled faces and flipped triangles along some hems, so its own edges can't
// be trusted to form a clean border. Painting the island at print size and tracing the painted
// pixels always gives one closed outline.
function outline(island, uv) {
  const mask = new Uint8Array(RES * RES)
  for (const tri of island) {
    const [a, b, c] = tri.map((i) => uv(i).map((v) => v * RES))
    const side = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
    const flip = side(a, b, ...c) < 0 ? -1 : 1
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])))
    const x1 = Math.min(RES - 1, Math.ceil(Math.max(a[0], b[0], c[0])))
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])))
    const y1 = Math.min(RES - 1, Math.ceil(Math.max(a[1], b[1], c[1])))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5
        const py = y + 0.5
        if (flip * side(a, b, px, py) >= 0 && flip * side(b, c, px, py) >= 0 && flip * side(c, a, px, py) >= 0) mask[y * RES + x] = 1
      }
    }
  }

  // Every pixel side between painted and empty, as an edge between pixel corners, running
  // clockwise on screen (painted pixel on the right).
  const filled = (x, y) => x >= 0 && y >= 0 && x < RES && y < RES && mask[y * RES + x] === 1
  const corner = (x, y) => y * (RES + 1) + x
  const out = new Map()
  const add = (ax, ay, bx, by) => {
    const from = corner(ax, ay)
    if (!out.has(from)) out.set(from, [])
    out.get(from).push(corner(bx, by))
  }
  for (let y = 0; y < RES; y++) {
    for (let x = 0; x < RES; x++) {
      if (!filled(x, y)) continue
      if (!filled(x, y - 1)) add(x, y, x + 1, y)
      if (!filled(x + 1, y)) add(x + 1, y, x + 1, y + 1)
      if (!filled(x, y + 1)) add(x + 1, y + 1, x, y + 1)
      if (!filled(x - 1, y)) add(x, y + 1, x, y)
    }
  }

  const point = (k) => [(k % (RES + 1)) / RES, Math.floor(k / (RES + 1)) / RES]
  let best = []
  for (const start of out.keys()) {
    if (!out.get(start).length) continue
    const loop = []
    let at = start
    while (out.get(at)?.length) {
      loop.push(at)
      at = out.get(at).pop()
    }
    const pts = loop.map(point)
    if (area(pts) > area(best)) best = pts
  }
  return simplify(best).flatMap(([u, v]) => [round(u), round(v)])
}

function area(pts) {
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    s += x1 * y2 - x2 * y1
  }
  return s / 2
}

// Douglas–Peucker on a closed loop, split at the point farthest from the first.
function simplify(pts) {
  let far = 0
  pts.forEach((p, i) => {
    if (Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]) > Math.hypot(pts[far][0] - pts[0][0], pts[far][1] - pts[0][1])) far = i
  })
  const a = dp(pts.slice(0, far + 1))
  const b = dp([...pts.slice(far), pts[0]])
  return [...a.slice(0, -1), ...b.slice(0, -1)]
}

function dp(pts) {
  if (pts.length < 3) return pts
  const [ax, ay] = pts[0]
  const [bx, by] = pts[pts.length - 1]
  const len = Math.hypot(bx - ax, by - ay) || 1
  let worst = 0
  let at = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len
    if (d > worst) [worst, at] = [d, i]
  }
  if (worst <= TOLERANCE) return [pts[0], pts[pts.length - 1]]
  return [...dp(pts.slice(0, at + 1)).slice(0, -1), ...dp(pts.slice(at))]
}

function round(v) {
  return Math.round(v * 10000) / 10000
}

const ORDER = ['front_peak', 'back_peak', 'left_peak', 'right_peak', 'front_valance', 'back_valance', 'left_valance', 'right_valance']
const body = Object.entries(result)
  .map(([size, parts]) => {
    const lines = ORDER.map((id) => `    ${id}: { up: ${parts[id].up}, points: [${parts[id].points.join(', ')}] },`)
    return `  '${size}': {\n${lines.join('\n')}\n  },`
  })
  .join('\n')

writeFileSync(
  OUT,
  `// Generated by scripts/extract-outlines.mjs from public/models. Do not edit by hand.
//
// Each part's outline on the print image as flat [u, v, u, v, …] pairs, 0–1 with v pointing down.
// \`up\` is the clockwise rotation in degrees that makes upright text read the right way up on the tent.

import type { PartOutline } from '@/core/types'
import type { PartId, SizeId } from './definition'

export const OUTLINES: Record<SizeId, Record<PartId, PartOutline>> = {
${body}
}
`,
)
console.log(`wrote ${OUT}`)
