const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

const pantoneKey = (name: string) =>
  name
    .toUpperCase()
    .replace(/^PANTONE\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Reads what a customer types into a colour field: a hex value ("#e4002b", "E4002B", "f00") or
 * a Pantone name from the list ("185 C", "185", "pantone 185c", "process blue").
 * Returns #RRGGBB, or null when it's neither.
 */
export function parseColor(input: string, pantone: Record<string, string>): string | null {
  const text = input.trim()
  // "185" is both a Pantone number and short hex, so without a # the Pantone list wins.
  if (!text.startsWith('#')) {
    const wanted = pantoneKey(text).replace(/(\d)C$/, '$1 C')
    for (const [name, value] of Object.entries(pantone)) {
      const key = pantoneKey(name)
      if (key === wanted || key === `${wanted} C`) return value
    }
  }
  const hex = HEX.exec(text)
  if (!hex) return null
  const digits = hex[1].length === 3 ? [...hex[1]].map((d) => d + d).join('') : hex[1]
  return `#${digits.toUpperCase()}`
}

export function pantoneName(hex: string, pantone: Record<string, string>) {
  return Object.keys(pantone).find((name) => pantone[name].toUpperCase() === hex.toUpperCase())
}

/** Dark ink on light colours, white on dark ones. */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const luma = (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000
  return luma > 150 ? '#1E2A3B' : '#FFFFFF'
}
