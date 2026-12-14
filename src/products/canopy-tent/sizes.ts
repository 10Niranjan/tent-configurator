// Widths are the nominal frame size. The 6.5 ft model ships at the 5 ft width,
// so every model is scaled to these numbers rather than trusted as-is.
const FOOT = 0.3048

export const SIZES = {
  '5x5': { label: '5 × 5 ft', width: 5 * FOOT, model: '/models/tent-5x5.glb' },
  '6.5x6.5': { label: '6.5 × 6.5 ft', width: 6.5 * FOOT, model: '/models/tent-6.5x6.5.glb' },
  '8x8': { label: '8 × 8 ft', width: 8 * FOOT, model: '/models/tent-8x8.glb' },
}

export type SizeId = keyof typeof SIZES
export const SIZE_IDS = Object.keys(SIZES) as SizeId[]
