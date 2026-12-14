import { useEffect } from 'react'
import { beginGesture, endGesture, redo, removeLayer, select, undo, updateLayer, useDesign } from './design-store'
import { findLayer } from '@/core/configuration'

const TYPING = 'input, textarea, select, [contenteditable], [role=listbox], [role=combobox], [role=radiogroup], [role=tablist]'

/** Delete, undo/redo and arrow-key nudging, unless the keys belong to a field or control. */
export function useShortcuts() {
  useEffect(() => {
    let nudging = false
    const stopNudge = () => {
      if (nudging) endGesture()
      nudging = false
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest(TYPING)) return
      const mod = e.ctrlKey || e.metaKey
      const key = e.key.toLowerCase()
      if (mod && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
        return
      }
      if (mod && key === 'y') {
        e.preventDefault()
        redo()
        return
      }
      const { layer: layerId, part, history } = useDesign.getState()
      const found = layerId ? findLayer(history.present, layerId) : null
      if (!found) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        removeLayer(found.layer.id)
      } else if (e.key === 'Escape') {
        select(part)
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        // Holding an arrow key is one move, so one undo step.
        if (!nudging) beginGesture()
        nudging = true
        const step = e.shiftKey ? 0.05 : 0.005
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        updateLayer(found.layer.id, { x: found.layer.x + dx, y: found.layer.y + dy })
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('keyup', stopNudge)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('keyup', stopNudge)
    }
  }, [])
}
