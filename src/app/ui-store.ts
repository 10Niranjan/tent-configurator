import { create } from 'zustand'

export type View = '2d' | '3d'
export type Tool = 'uploads' | 'text' | 'color' | 'layers'

export const useUi = create(() => ({
  view: '2d' as View,
  tool: 'uploads' as Tool,
  zoom: 100,
  debug: false,
  camera: 'orbit',
}))
