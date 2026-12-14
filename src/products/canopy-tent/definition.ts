import type { ProductDefinition, SizeDef } from '@/core/types'
import { OUTLINES } from './outlines'

export type SizeId = '5x5' | '6.5x6.5' | '8x8'
export type PartId =
  | 'front_peak'
  | 'back_peak'
  | 'left_peak'
  | 'right_peak'
  | 'front_valance'
  | 'back_valance'
  | 'left_valance'
  | 'right_valance'

const FOOT = 0.3048

// The 6.5 ft model ships at the 5 ft size, which is why each size states its real width.
export const SIZES: Record<SizeId, SizeDef> = {
  '5x5': { id: '5x5', label: '5 × 5 ft', width: 5 * FOOT, model: '/models/tent-5x5.glb', outlines: OUTLINES['5x5'] },
  '6.5x6.5': {
    id: '6.5x6.5',
    label: '6.5 × 6.5 ft',
    width: 6.5 * FOOT,
    model: '/models/tent-6.5x6.5.glb',
    outlines: OUTLINES['6.5x6.5'],
  },
  '8x8': { id: '8x8', label: '8 × 8 ft', width: 8 * FOOT, model: '/models/tent-8x8.glb', outlines: OUTLINES['8x8'] },
}
export const SIZE_IDS = Object.keys(SIZES) as SizeId[]

// Usual sRGB stand-ins for Pantone Solid Coated. Close enough to choose by; the print shop
// matches the real ink.
const PANTONE: Record<string, string> = {
  'Yellow C': '#FEDD00',
  '109 C': '#FFD100',
  '123 C': '#FFC72C',
  '151 C': '#FF8200',
  '021 C': '#FE5000',
  '185 C': '#E4002B',
  '186 C': '#C8102E',
  'Rhodamine Red C': '#E10098',
  '219 C': '#DA1884',
  '2597 C': '#5C068C',
  '2685 C': '#330072',
  '286 C': '#0033A0',
  '300 C': '#005EB8',
  'Process Blue C': '#0085CA',
  '2925 C': '#009CDE',
  '289 C': '#0C2340',
  '3405 C': '#00AF66',
  '355 C': '#009639',
  '348 C': '#00843D',
  '4625 C': '#4F2C1D',
  'Cool Gray 7 C': '#97999B',
  'Cool Gray 11 C': '#53565A',
  'Black C': '#2D2926',
}

export const canopyTent: ProductDefinition = {
  id: 'canopy-tent',
  name: 'Canopy tent',
  parts: [
    { id: 'front_peak', label: 'Front peak', group: 'peak' },
    { id: 'back_peak', label: 'Back peak', group: 'peak' },
    { id: 'left_peak', label: 'Left peak', group: 'peak' },
    { id: 'right_peak', label: 'Right peak', group: 'peak' },
    { id: 'front_valance', label: 'Front valance', group: 'valance' },
    { id: 'back_valance', label: 'Back valance', group: 'valance' },
    { id: 'left_valance', label: 'Left valance', group: 'valance' },
    { id: 'right_valance', label: 'Right valance', group: 'valance' },
  ],
  groups: [
    {
      id: 'all',
      label: 'All parts',
      parts: [
        'front_peak',
        'back_peak',
        'left_peak',
        'right_peak',
        'front_valance',
        'back_valance',
        'left_valance',
        'right_valance',
      ],
    },
    { id: 'valances', label: 'All valances', parts: ['front_valance', 'back_valance', 'left_valance', 'right_valance'] },
  ],
  sizes: Object.values(SIZES),
  options: [
    {
      id: 'size',
      label: 'Size',
      choices: SIZE_IDS.map((id) => ({ value: id, label: SIZES[id].label })),
      default: '8x8',
    },
    {
      id: 'frame',
      label: 'Frame',
      choices: [
        { value: 'standard', label: 'Steel frame' },
        { value: 'canopy', label: 'Canopy only' },
        { value: 'light-up', label: 'Light-up frame' },
      ],
    },
    {
      id: 'sideWalls',
      label: 'Side walls',
      choices: [
        { value: 'none', label: 'None' },
        { value: '1-single', label: '1 wall, printed one side' },
        { value: '3-single', label: '3 walls, printed one side' },
        { value: '1-double', label: '1 wall, printed both sides' },
        { value: '3-double', label: '3 walls, printed both sides' },
      ],
    },
    {
      id: 'halfWalls',
      label: 'Half walls',
      choices: [
        { value: 'none', label: 'None' },
        { value: 'single', label: 'Pair, printed one side' },
        { value: 'double', label: 'Pair, printed both sides' },
      ],
    },
  ],
  unavailable: [
    {
      when: { sideWalls: ['3-single', '3-double'], halfWalls: ['single', 'double'] },
      reason: 'Half walls need two open sides, so they can’t go with 3 side walls.',
    },
  ],
  baseColor: '#F1B241',
  pantone: PANTONE,
  swatches: ['White', 'Black C', '185 C', '021 C', '123 C', '355 C', '300 C', '286 C', '2685 C', 'Cool Gray 7 C'],
  // Self-hosted from @fontsource, imported in index.css. A font only downloads once it's used.
  fonts: [
    { name: 'Archivo', family: 'Archivo Variable' },
    { name: 'Anton', family: 'Anton' },
    { name: 'Bebas Neue', family: 'Bebas Neue' },
    { name: 'Oswald', family: 'Oswald Variable' },
    { name: 'Roboto Slab', family: 'Roboto Slab Variable' },
    { name: 'Permanent Marker', family: 'Permanent Marker' },
    { name: 'Pacifico', family: 'Pacifico' },
  ],
  cameraViews: [
    { id: 'orbit', label: 'Orbit', position: [0.72, 0.55, 0.9] },
    { id: 'front', label: 'Front', position: [0, 0.3, 1] },
    { id: 'back', label: 'Back', position: [0, 0.3, -1] },
    { id: 'left', label: 'Left', position: [-1, 0.3, 0] },
    { id: 'right', label: 'Right', position: [1, 0.3, 0] },
    { id: 'top', label: 'Top', position: [0, 1.15, 0.001] },
  ],
}
