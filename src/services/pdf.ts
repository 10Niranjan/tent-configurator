import { jsPDF } from 'jspdf'
import { pantoneName } from '../core/color.ts'
import type { Configuration, Layer, ProductDefinition } from '../core/types.ts'
import type { Quote } from './pricing.ts'

type Priced = Extract<Quote, { ok: true }>

export interface SummaryData {
  product: ProductDefinition
  /** The design, saved under the id the order will quote. */
  config: Configuration
  /** Null when the price API couldn't be reached. */
  quote: Priced | null
  date: Date
  /** JPEG data URL of the flat print sheet, which is square. */
  layout: string
  snapshots: { label: string; image: string }[]
}

// A4 in millimetres.
const PAGE = { width: 210, height: 297, margin: 15 }
const CONTENT = PAGE.width - PAGE.margin * 2
const RIGHT = PAGE.width - PAGE.margin
const BOTTOM = PAGE.height - 20
const INK = '#1E2A3B'
const MUTED = '#5B6575'
const RULE = '#D6D9DE'

// The fonts built into PDF readers only cover Western European text. Anything else would come out
// as garbage, so it's replaced; the print layout and the design data still carry it exactly.
const EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'
export function printable(text: string) {
  return Array.from(text.replaceAll('\n', ' / '), (char) => {
    const code = char.codePointAt(0)!
    return (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || EXTRA.includes(char) ? char : '?'
  }).join('')
}

export function buildSummary(data: SummaryData) {
  const { product, config } = data
  const id = config.id ?? 'unsaved'
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setProperties({
    title: `${product.name} design ${id}`,
    subject: `Design ${id}`,
    keywords: id,
    creator: 'Canopy tent configurator',
  })

  orderPage(doc, data, id)
  doc.addPage()
  layoutPage(doc, data)
  doc.addPage()
  dataPages(doc, config)

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    write(doc, id, PAGE.margin, PAGE.height - 10, { size: 8, color: MUTED })
    write(doc, `Page ${page} of ${pages}`, RIGHT, PAGE.height - 10, { size: 8, color: MUTED, align: 'right' })
  }
  return doc
}

interface Style {
  size?: number
  bold?: boolean
  color?: string
  align?: 'left' | 'right'
}

function write(doc: jsPDF, text: string | string[], x: number, y: number, style: Style = {}) {
  doc.setFont('helvetica', style.bold ? 'bold' : 'normal')
  doc.setFontSize(style.size ?? 10)
  doc.setTextColor(style.color ?? INK)
  doc.text(text, x, y, { align: style.align ?? 'left' })
}

function rule(doc: jsPDF, y: number, color = RULE) {
  doc.setDrawColor(color)
  doc.setLineWidth(0.25)
  doc.line(PAGE.margin, y, RIGHT, y)
}

function swatch(doc: jsPDF, hex: string, x: number, y: number) {
  doc.setFillColor(hex)
  doc.setDrawColor(RULE)
  doc.setLineWidth(0.25)
  doc.rect(x, y, 3.2, 3.2, 'FD')
}

function colorText(hex: string, product: ProductDefinition) {
  const name = hex.toUpperCase() === '#FFFFFF' ? 'White' : pantoneName(hex, product.pantone)
  return name ? `${name}, ${hex.toUpperCase()}` : hex.toUpperCase()
}

const money = (cents: number, currency: string) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency, maximumFractionDigits: 0 })

function orderPage(doc: jsPDF, { product, config, quote, date, snapshots }: SummaryData, id: string) {
  write(doc, product.name, PAGE.margin, 22, { size: 20, bold: true })
  write(doc, 'Production summary', PAGE.margin, 29, { size: 11, color: MUTED })
  write(doc, id, RIGHT, 22, { size: 14, bold: true, align: 'right' })
  write(doc, date.toLocaleDateString('en-US', { dateStyle: 'long' }), RIGHT, 29, { color: MUTED, align: 'right' })
  rule(doc, 34, INK)

  const gap = 6
  const width = (CONTENT - gap) / 2
  const height = width * 0.75
  snapshots.forEach((shot, i) => {
    const x = PAGE.margin + i * (width + gap)
    doc.addImage(shot.image, 'JPEG', x, 40, width, height)
    write(doc, shot.label, x, 40 + height + 4.5, { size: 8, color: MUTED })
  })

  let y = 40 + height + 16
  write(doc, 'Order', PAGE.margin, y, { size: 12, bold: true })
  y += 7
  for (const option of product.options) {
    const choice = option.choices.find((c) => c.value === config.options[option.id])
    write(doc, option.label, PAGE.margin, y, { color: MUTED })
    write(doc, choice?.label ?? config.options[option.id], PAGE.margin + 40, y)
    y += 5.5
  }
  write(doc, 'Base color', PAGE.margin, y, { color: MUTED })
  swatch(doc, config.baseColor, PAGE.margin + 40, y - 2.8)
  write(doc, colorText(config.baseColor, product), PAGE.margin + 45, y)

  y += 14
  write(doc, 'Price', PAGE.margin, y, { size: 12, bold: true })
  y += 7
  if (!quote) {
    write(doc, 'The price couldn’t be fetched when this PDF was made.', PAGE.margin, y, { color: MUTED })
    return
  }
  for (const line of quote.lines) {
    write(doc, printable(line.label), PAGE.margin, y)
    write(doc, line.amount ? money(line.amount, quote.currency) : 'Included', RIGHT, y, { align: 'right' })
    if (line.note) {
      y += 4
      write(doc, printable(line.note), PAGE.margin, y, { size: 8, color: MUTED })
    }
    y += 6
  }
  rule(doc, y - 2, INK)
  write(doc, 'Total', PAGE.margin, y + 5, { size: 14, bold: true })
  write(doc, money(quote.total, quote.currency), RIGHT, y + 5, { size: 14, bold: true, align: 'right' })
}

const COLUMNS = [
  { title: 'Part', width: 27 },
  { title: 'Color', width: 30 },
  { title: 'Layer', width: 13 },
  { title: 'Content', width: 36 },
  { title: 'Style', width: 32 },
  { title: 'Position x, y', width: 20 },
  { title: 'Size', width: 12 },
  { title: 'Turn', width: 10 },
]

function layerCells(layer: Layer, config: Configuration) {
  const percent = (n: number) => `${Math.round(n * 100)}%`
  const common = [`${percent(layer.x)}, ${percent(layer.y)}`]
  const turn = `${Math.round(layer.rotation)}°`
  if (layer.type === 'image') {
    const name = config.assets[layer.assetId]?.name ?? 'Missing file'
    return ['Image', printable(name), '', ...common, percent(layer.width), turn]
  }
  const style = [layer.font, layer.bold && 'bold', layer.italic && 'italic', layer.color.toUpperCase(), `${layer.align} aligned`]
  return ['Text', printable(layer.text), style.filter(Boolean).join(', '), ...common, percent(layer.size), turn]
}

function layoutPage(doc: jsPDF, { product, config, layout }: SummaryData) {
  write(doc, 'Print layout', PAGE.margin, 22, { size: 14, bold: true })
  write(doc, 'Front is at the bottom of the sheet, back at the top, left and right at the sides.', PAGE.margin, 28, {
    size: 9,
    color: MUTED,
  })

  const side = 150
  const x = (PAGE.width - side) / 2
  const top = 36
  doc.addImage(layout, 'JPEG', x, top, side, side)
  cropMarks(doc, x, top, side)

  let y = top + side + 10
  const header = () => {
    let cx = PAGE.margin
    for (const column of COLUMNS) {
      write(doc, column.title, cx, y, { size: 8, bold: true })
      cx += column.width
    }
    rule(doc, y + 1.8, INK)
    y += 2.5
  }
  header()

  const written = [
    ...Object.values(config.assets).map((asset) => asset.name),
    ...Object.values(config.parts).flatMap((part) => part.layers.map((l) => (l.type === 'text' ? l.text : ''))),
  ]
  const replaced = written.some((text) => printable(text) !== text.replaceAll('\n', ' / '))
  for (const part of product.parts) {
    const { color, layers } = config.parts[part.id]
    const rows = layers.length ? layers.map((layer) => layerCells(layer, config)) : [['', 'No print', '', '', '', '']]
    rows.forEach((cells, i) => {
      const first = i === 0
      const row = [first ? part.label : '', first ? colorText(color, product) : '', ...cells]
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      const wrapped = row.map(
        (text, c) => doc.splitTextToSize(text, COLUMNS[c].width - (c === 1 ? 6.5 : 2)) as string[],
      )
      const height = Math.max(...wrapped.map((lines) => lines.length)) * 3.5 + 2
      if (y + height > BOTTOM) {
        doc.addPage()
        y = 20
        header()
      }
      let cx = PAGE.margin
      wrapped.forEach((lines, c) => {
        const indent = c === 1 && first ? 4.5 : 0
        if (indent) swatch(doc, color, cx, y + 1)
        write(doc, lines, cx + indent, y + 3.8, { size: 8 })
        cx += COLUMNS[c].width
      })
      y += height
      rule(doc, y)
    })
  }

  const notes = [
    'Layers are listed bottom to top. Position is a layer’s center and size is its width (image) or letter height (text),',
    'both as a share of the part, measured upright.',
    ...(replaced ? ['“?” marks a character this table can’t show. The layout picture and design data have it.'] : []),
  ]
  if (y + notes.length * 3.8 + 4 > BOTTOM) {
    doc.addPage()
    y = 16
  }
  write(doc, notes, PAGE.margin, y + 6, { size: 8, color: MUTED })
}

// Two short ticks at each corner, the way they sit on a print proof.
function cropMarks(doc: jsPDF, x: number, y: number, side: number) {
  doc.setDrawColor(INK)
  doc.setLineWidth(0.2)
  for (const [cx, sx] of [[x, -1], [x + side, 1]]) {
    for (const [cy, sy] of [[y, -1], [y + side, 1]]) {
      doc.line(cx + sx * 1.5, cy, cx + sx * 5, cy)
      doc.line(cx, cy + sy * 1.5, cx, cy + sy * 5)
    }
  }
}

// The whole design as data, without the image files, so an order can be rebuilt from its PDF.
function dataPages(doc: jsPDF, config: Configuration) {
  const assets = Object.fromEntries(
    Object.entries(config.assets).map(([key, { name, mime }]) => [key, { name, mime }]),
  )
  // Objects with nothing nested (each layer, the options) sit on one line, to save pages. Escaping
  // everything outside ASCII keeps every character exact in the built-in font.
  const json = JSON.stringify({ ...config, assets }, null, 2)
    .replace(/\{\n\s+([^{}[\]]+?)\n\s+\}/g, (_, body: string) => `{ ${body.replace(/\n\s+/g, ' ')} }`)
    .replace(/[^\x20-\x7e\n]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)

  write(doc, 'Design data', PAGE.margin, 22, { size: 14, bold: true })
  write(doc, 'The design as saved. Image files are left out; each is listed by name.', PAGE.margin, 28, {
    size: 9,
    color: MUTED,
  })
  let y = 36
  doc.setFont('courier', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(INK)
  // Courier is fixed width, so 112 characters fill a line; longer ones break after a comma.
  for (const line of json.split('\n').flatMap((l) => l.match(/.{1,111}(?:,|$)|.{1,112}/g) ?? [''])) {
    if (y > BOTTOM) {
      doc.addPage()
      y = 20
    }
    doc.text(line, PAGE.margin, y)
    y += 3.2
  }
}
