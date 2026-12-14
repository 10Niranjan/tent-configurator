import { create } from 'zustand'
import type { SizeId } from '@/products/canopy-tent/definition'

export type View = '2d' | '3d'
export type Tool = 'uploads' | 'text' | 'color' | 'layers'

export const useUi = create(() => ({
  view: '2d' as View,
  tool: 'uploads' as Tool,
  zoom: 100,
  debug: false,
  camera: 'orbit',
  // Moves into the design store with the other product options in chunk 4.
  size: '8x8' as SizeId,
}))
