/**
 * Lets code outside the 3D view ask it for pictures of the tent without importing three.js.
 * The viewer registers here while a tent is loaded.
 */
export interface Snapshot {
  label: string
  /** JPEG data URL. */
  image: string
}

let take: (() => Snapshot[]) | null = null

export function provideSnapshots(fn: () => Snapshot[]) {
  take = fn
  return () => {
    if (take === fn) take = null
  }
}

/** Null while the tent is still loading. */
export const takeSnapshots = () => take?.() ?? null
