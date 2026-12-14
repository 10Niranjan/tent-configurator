import type { Configuration } from '@/core/types'

const KEY = 'canopy-tent-design'

export function loadDesign(): unknown {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export type SaveResult = 'saved' | 'saved-without-images' | 'not-saved'

/**
 * Keeps the design in this browser. Uploaded images are most of a design's size, so when
 * storage is full the design is saved without them: colours, text and positions still survive
 * a refresh, and the images ask to be uploaded again.
 */
export function saveDesign(config: Configuration): SaveResult {
  try {
    localStorage.setItem(KEY, JSON.stringify(config))
    return 'saved'
  } catch {
    // Storage full (or blocked, as in some private windows).
  }
  try {
    const assets = Object.fromEntries(Object.entries(config.assets).map(([id, a]) => [id, { ...a, src: '' }]))
    localStorage.setItem(KEY, JSON.stringify({ ...config, assets }))
    return 'saved-without-images'
  } catch {
    return 'not-saved'
  }
}
