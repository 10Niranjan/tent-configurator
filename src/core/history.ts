/**
 * Undo history over immutable snapshots. While a gesture (a drag, a slider scrub) is running,
 * changes replace the present without adding steps; ending it adds one step for the whole move.
 */
export interface History<T> {
  past: T[]
  present: T
  future: T[]
  /** The state when the running gesture began. */
  gesture?: T
}

const LIMIT = 100

export const startHistory = <T>(present: T): History<T> => ({ past: [], present, future: [] })

export function record<T>(history: History<T>, next: T): History<T> {
  if (next === history.present) return history
  if (history.gesture !== undefined) return { ...history, present: next }
  return { past: [...history.past, history.present].slice(-LIMIT), present: next, future: [] }
}

export function beginGesture<T>(history: History<T>): History<T> {
  return history.gesture === undefined ? { ...history, gesture: history.present } : history
}

export function endGesture<T>(history: History<T>): History<T> {
  const { gesture, ...rest } = history
  if (gesture === undefined || gesture === history.present) return rest
  return { past: [...history.past, gesture].slice(-LIMIT), present: history.present, future: [] }
}

export function undo<T>(history: History<T>): History<T> {
  const settled = endGesture(history)
  const previous = settled.past.at(-1)
  if (previous === undefined) return settled
  return { past: settled.past.slice(0, -1), present: previous, future: [settled.present, ...settled.future] }
}

export function redo<T>(history: History<T>): History<T> {
  const settled = endGesture(history)
  const [next, ...future] = settled.future
  if (next === undefined) return settled
  return { past: [...settled.past, settled.present], present: next, future }
}
