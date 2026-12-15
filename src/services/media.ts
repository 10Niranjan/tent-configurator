import { useSyncExternalStore } from 'react'
import { textFont } from '@/core/render'
import type { Asset, Configuration, ImageLayer } from '@/core/types'
import { canopyTent } from '@/products/canopy-tent/definition'

// Images and fonts load in the background. Drawing code asks for what it needs and gets
// whatever is ready; anything that finishes later bumps `version` so the drawing runs again.

let version = 0
const listeners = new Set<() => void>()
const bump = () => {
  version++
  listeners.forEach((listener) => listener())
}

export function useMediaVersion() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => version,
  )
}

const images = new Map<string, HTMLImageElement>()

export function imageFor(assets: Record<string, Asset>, layer: ImageLayer) {
  const src = assets[layer.assetId]?.src
  if (!src) return 'missing'
  let image = images.get(src)
  if (!image) {
    image = new Image()
    image.onload = bump
    image.src = src
    images.set(src, image)
  }
  return image.complete && image.naturalWidth ? image : undefined
}

const requested = new Set<string>()

/** CSS family for a font name. Starts the download the first time a font is asked for. */
export function familyFor(font: string) {
  const family = canopyTent.fonts.find((f) => f.name === font)?.family ?? canopyTent.fonts[0].family
  for (const variant of ['400', '700', 'italic 400', 'italic 700']) {
    const spec = `${variant} 32px "${family}"`
    if (requested.has(spec)) continue
    requested.add(spec)
    document.fonts.load(spec).then(bump, () => {})
  }
  return family
}

/** Resolves once every font and image the design uses has loaded, for drawing it in one go. */
export function whenMediaReady(config: Configuration) {
  const layers = Object.values(config.parts).flatMap((part) => part.layers)
  return Promise.all(
    layers.map((layer) => {
      if (layer.type === 'text') return document.fonts.load(textFont(layer, 32, familyFor(layer.font)))
      imageFor(config.assets, layer)
      // A file that can't be decoded draws as nothing on screen too, so it doesn't stop the rest.
      return images.get(config.assets[layer.assetId]?.src ?? '')?.decode().catch(() => {})
    }),
  )
}
