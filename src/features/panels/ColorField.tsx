import { useEffect, useId, useRef, useState } from 'react'
import { beginGesture, endGesture } from '@/app/design-store'
import { Input } from '@/components/ui/input'
import { pantoneName, parseColor } from '@/core/color'
import { canopyTent } from '@/products/canopy-tent/definition'

const { pantone } = canopyTent
const WHITE = '#FFFFFF'
const hexOf = (name: string) => (name === 'White' ? WHITE : pantone[name])
const nameOf = (hex: string) => (hex.toUpperCase() === WHITE ? 'White' : pantoneName(hex, pantone))

/**
 * Pantone-style chips (colour on top, its name on a white strip below), a field that takes a
 * hex value or a Pantone name, and the system colour picker for anything else.
 */
export function ColorField({ value, onChange, label }: { value: string; onChange: (hex: string) => void; label: string }) {
  const [showAll, setShowAll] = useState(false)
  const [draft, setDraft] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const errorId = useId()
  const chips = showAll ? ['White', ...Object.keys(pantone)] : canopyTent.swatches

  // The picker fires input while dragging and change when done: one undo step per visit.
  useEffect(() => {
    const input = picker.current
    if (!input) return
    let open = false
    const onInput = () => {
      if (!open) beginGesture()
      open = true
      onChange(input.value.toUpperCase())
    }
    const onDone = () => {
      if (open) endGesture()
      open = false
    }
    input.addEventListener('input', onInput)
    input.addEventListener('change', onDone)
    return () => {
      input.removeEventListener('input', onInput)
      input.removeEventListener('change', onDone)
    }
  }, [onChange])

  const apply = () => {
    if (draft === null) return
    const hex = parseColor(draft, pantone)
    if (hex) {
      onChange(hex)
      setDraft(null)
      setProblem(null)
    } else if (draft.trim()) {
      setProblem(`“${draft.trim()}” isn't a hex value or a Pantone color on our list. Try #E4002B or 185 C.`)
    }
  }

  return (
    <div>
      <ul className="grid grid-cols-4 gap-1.5" aria-label={`${label}: color chips`}>
        {chips.map((name) => {
          const hex = hexOf(name)
          const on = hex.toUpperCase() === value.toUpperCase()
          return (
            <li key={name}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onChange(hex)}
                className="block w-full overflow-hidden rounded-xs text-left ring-1 ring-rule aria-pressed:ring-2 aria-pressed:ring-magenta"
              >
                <span className="block h-7" style={{ background: hex }} />
                <span className="block h-8 bg-white px-1 py-0.5 text-xs leading-tight">{name}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        className="mt-2 text-xs font-medium text-ink-muted underline underline-offset-2 hover:text-ink"
        onClick={() => setShowAll((all) => !all)}
      >
        {showAll ? 'Fewer colors' : `All ${Object.keys(pantone).length + 1} colors`}
      </button>

      <div className="mt-3 flex gap-2">
        <label className="relative size-8 shrink-0 overflow-hidden rounded-md ring-1 ring-rule" title="Pick any color">
          <span className="sr-only">Pick any color</span>
          <span className="absolute inset-0" style={{ background: value }} aria-hidden="true" />
          <input ref={picker} type="color" value={value.toLowerCase()} onChange={() => {}} className="absolute inset-0 opacity-0" />
        </label>
        <Input
          aria-label={`${label}: hex value or Pantone name`}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? errorId : undefined}
          value={draft ?? nameOf(value) ?? value}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={apply}
          onKeyDown={(e) => e.key === 'Enter' && apply()}
        />
      </div>
      {problem ? (
        <p id={errorId} className="mt-1.5 text-xs text-error">
          {problem}
        </p>
      ) : null}
    </div>
  )
}
