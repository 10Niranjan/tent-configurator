import { clearParts, setColor, select, useConfig, useDesign } from '@/app/design-store'
import { useUi } from '@/app/ui-store'
import GlideSelect from '@/components/bits/GlideSelect'
import HoldButton from '@/components/bits/HoldButton'
import { canopyTent } from '@/products/canopy-tent/definition'
import { ColorField } from './ColorField'

const TARGETS = [
  ...canopyTent.groups.map((g) => ({ value: g.id, label: g.label })),
  ...canopyTent.parts.map((p) => ({ value: p.id, label: p.label })),
]

export function ColorPanel() {
  const config = useConfig()
  const part = useDesign((s) => s.part)
  const target = useUi((s) => s.colorTarget) ?? part
  const group = canopyTent.groups.find((g) => g.id === target)
  const label = TARGETS.find((t) => t.value === target)?.label ?? target
  const color = group ? config.parts[group.parts[0]].color : config.parts[target].color

  const pick = (value: string) => {
    if (canopyTent.groups.some((g) => g.id === value)) useUi.setState({ colorTarget: value })
    else {
      select(value)
      useUi.setState({ colorTarget: null })
    }
  }

  return (
    <>
      <p className="mt-1 text-ink-muted">Click a part on the sheet, or choose one here.</p>
      <div className="mt-4">
        <GlideSelect ariaLabel="Part to color" options={TARGETS} value={target} onChange={pick} className="w-full" menuWidth={248} />
      </div>
      <div className="mt-4">
        <ColorField label={label} value={color} onChange={(hex) => setColor(target, hex)} />
      </div>
      {target === 'all' ? (
        <p className="mt-3 text-xs text-ink-muted">This also colors the seams between parts.</p>
      ) : null}
      <section className="mt-6 border-t pt-4">
        <h3 className="text-xs font-medium text-ink-muted">Start this part again</h3>
        <p className="mt-1 text-xs text-ink-muted">Removes its images and text and sets it back to the base color.</p>
        <HoldButton
          key={target}
          className="mt-2 w-full"
          size="sm"
          doneLabel="Cleared"
          resetAfter={900}
          onHold={() => clearParts(target)}
        >
          Hold to clear {group ? label.toLowerCase() : `the ${label.toLowerCase()}`}
        </HoldButton>
      </section>
    </>
  )
}
