import { create } from 'zustand'

export type View = '2d' | '3d'
export type Tool = 'uploads' | 'text' | 'color' | 'layers'

export interface Toast {
  id: number
  title: string
  description?: string
}

export const useUi = create(() => ({
  view: '2d' as View,
  tool: 'uploads' as Tool,
  /** On phones the tool panel is a sheet over the page; on wider screens it's always shown. */
  sheet: false,
  zoom: 100,
  debug: false,
  camera: 'orbit',
  /** A group such as "all" picked in the colour panel; null means the selected part. */
  colorTarget: null as string | null,
  toast: null as Toast | null,
}))

export const ZOOM_MIN = 25
export const ZOOM_MAX = 400

export function zoomTo(zoom: number) {
  useUi.setState({ zoom: Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom))) })
}

let toastId = 0
export function showToast(title: string, description?: string) {
  useUi.setState({ toast: { id: ++toastId, title, description } })
}
