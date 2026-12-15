import { addText, beginGesture, endGesture, updateLayer, useConfig, useDesign } from '@/app/design-store'
import GlideSelect from '@/components/bits/GlideSelect'
import RubberSegment from '@/components/bits/RubberSegment'
import SquishSwitch from '@/components/bits/SquishSwitch'
import { Button } from '@/components/ui/button'
import { findLayer } from '@/core/configuration'
import type { TextLayer } from '@/core/types'
import { canopyTent } from '@/products/canopy-tent/definition'
import { familyFor } from '@/services/media'
import { ColorField } from './ColorField'
import { LayerArrange } from './LayerArrange'
import { Scrub } from './Scrub'

const FONTS = canopyTent.fonts.map((f) => ({
  value: f.name,
  label: <span style={{ fontFamily: `"${f.family}"` }}>{f.name}</span>,
}))
const ALIGN = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

export function TextPanel() {
  const config = useConfig()
  const partId = useDesign((s) => s.part)
  const layerId = useDesign((s) => s.layer)
  const found = layerId ? findLayer(config, layerId) : null
  const layer = found?.layer.type === 'text' ? found.layer : null
  const partLabel = canopyTent.parts.find((p) => p.id === partId)?.label.toLowerCase()

  const add = () => {
    addText()
    requestAnimationFrame(() => {
      const field = document.getElementById('text-wording') as HTMLTextAreaElement | null
      field?.focus()
      field?.select()
    })
  }

  return (
    <>
      <p className="mt-1 text-ink-muted">Add a line of text, then choose its font, size and color.</p>
      <Button className="mt-4 w-full" onClick={add}>
        Add text to the {partLabel}
      </Button>
      {layer && found ? (
        <TextSettings layer={layer} index={found.index} count={config.parts[found.partId].layers.length} />
      ) : (
        <p className="mt-4 text-xs text-ink-muted">Select text on the sheet to change it. Double-click or double-tap it to edit the wording.</p>
      )}
    </>
  )
}

function TextSettings({ layer, index, count }: { layer: TextLayer; index: number; count: number }) {
  familyFor(layer.font)
  const set = (patch: Partial<Omit<TextLayer, 'id' | 'type'>>) => updateLayer(layer.id, patch)
  return (
    <div className="mt-6 space-y-4 border-t pt-4">
      <label className="block">
        <span className="text-xs font-medium text-ink-muted">Wording</span>
        <textarea
          id="text-wording"
          rows={2}
          value={layer.text}
          onFocus={beginGesture}
          onBlur={endGesture}
          onChange={(e) => set({ text: e.target.value })}
          className="mt-1 block w-full resize-y rounded-md border border-input bg-white px-2.5 py-1.5"
        />
      </label>
      <div>
        <span className="text-xs font-medium text-ink-muted">Font</span>
        <GlideSelect
          ariaLabel="Font"
          options={FONTS}
          value={layer.font}
          onChange={(font) => set({ font })}
          className="mt-1 w-full"
          menuWidth={248}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Scrub label="Size" suffix="%" min={2} max={100} value={Math.round(layer.size * 100)} onChange={(v) => set({ size: v / 100 })} />
      </div>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-ink-muted">Line alignment</span>
        <RubberSegment
          aria-label="Line alignment"
          size="sm"
          items={ALIGN}
          value={layer.align}
          onChange={(align) => set({ align: align as TextLayer['align'] })}
        />
      </div>
      <div className="flex gap-5">
        <SquishSwitch label="Bold" checked={layer.bold} onChange={(bold) => set({ bold })} className="text-xs font-medium" />
        <SquishSwitch label="Italic" checked={layer.italic} onChange={(italic) => set({ italic })} className="text-xs font-medium" />
      </div>
      <div>
        <span className="text-xs font-medium text-ink-muted">Color</span>
        <div className="mt-1">
          <ColorField label="Text color" value={layer.color} onChange={(color) => set({ color })} />
        </div>
      </div>
      <LayerArrange layer={layer} index={index} count={count} />
    </div>
  )
}
