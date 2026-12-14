import type { Asset } from '@/core/types'

const MAX_BYTES = 10 * 1024 * 1024
// The whole print sheet is 2048 px, so no single upload ever needs more than that.
const MAX_SIDE = 2048
const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml' }

/** Checks and prepares an upload. Throws an Error whose message can be shown to the customer. */
export async function readUpload(file: File): Promise<Asset> {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const mime = Object.values(TYPES).includes(file.type) ? file.type : TYPES[extension]
  if (!mime) throw new Error(`${file.name} can't be used. Upload a JPG, PNG or SVG.`)
  if (file.size > MAX_BYTES) {
    throw new Error(`${file.name} is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 10 MB.`)
  }

  try {
    if (mime === 'image/svg+xml') return { name: file.name, mime: 'image/png', src: await rasterizeSvg(await file.text()) }
    const original = await asDataUrl(file)
    const image = await load(original)
    if (Math.max(image.naturalWidth, image.naturalHeight) <= MAX_SIDE) return { name: file.name, mime, src: original }
    return { name: file.name, mime, src: draw(image, image.naturalWidth, image.naturalHeight, mime) }
  } catch {
    throw new Error(`${file.name} couldn't be opened. It may be damaged; try exporting it again.`)
  }
}

// An SVG without a width and height draws at a browser-dependent size (or not at all), so it's
// given an explicit size from its viewBox and turned into a PNG once, here.
async function rasterizeSvg(text: string) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (svg.nodeName !== 'svg') throw new Error('not an svg')
  const box = svg.getAttribute('viewBox')?.split(/[\s,]+/).map(Number)
  const w = parseFloat(svg.getAttribute('width') ?? '') || box?.[2] || 512
  const h = parseFloat(svg.getAttribute('height') ?? '') || box?.[3] || 512
  if (!box) svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
  svg.setAttribute('width', String(w))
  svg.setAttribute('height', String(h))
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
  try {
    const image = await load(url)
    const scale = MAX_SIDE / Math.max(w, h)
    return draw(image, w * scale, h * scale, 'image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

function draw(image: HTMLImageElement, w: number, h: number, mime: string) {
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return mime === 'image/jpeg' ? canvas.toDataURL('image/jpeg', 0.9) : canvas.toDataURL('image/png')
}

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

function asDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
