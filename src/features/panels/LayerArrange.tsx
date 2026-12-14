import { AlignHorizontalCenterIcon, ArrowDown02Icon, ArrowUp02Icon, Delete02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { centerLayer, moveLayer, removeLayer, updateLayer } from '@/app/design-store'
import FuseButton from '@/components/bits/FuseButton'
import { Button } from '@/components/ui/button'
import type { Layer } from '@/core/types'
import { Scrub } from './Scrub'

/** Position, rotation, stacking and delete for the selected layer. */
export function LayerArrange({ layer, index, count }: { layer: Layer; index: number; count: number }) {
  const percent = (n: number) => Math.round(n * 1000) / 10
  return (
    <section className="mt-6 border-t pt-4" aria-label="Position">
      <h3 className="text-xs font-medium text-ink-muted">Position on the part</h3>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Scrub label="X" suffix="%" min={-50} max={150} step={0.5} value={percent(layer.x)} onChange={(v) => updateLayer(layer.id, { x: v / 100 })} />
        <Scrub label="Y" suffix="%" min={-50} max={150} step={0.5} value={percent(layer.y)} onChange={(v) => updateLayer(layer.id, { y: v / 100 })} />
        <Scrub
          label="Rotate"
          suffix="°"
          min={-180}
          max={180}
          value={Math.round(layer.rotation)}
          onChange={(v) => updateLayer(layer.id, { rotation: v })}
        />
        <Button variant="outline" onClick={() => centerLayer(layer.id)}>
          <HugeiconsIcon icon={AlignHorizontalCenterIcon} size={16} strokeWidth={1.75} />
          Center
        </Button>
        <Button variant="outline" disabled={index === count - 1} onClick={() => moveLayer(layer.id, 1)}>
          <HugeiconsIcon icon={ArrowUp02Icon} size={16} strokeWidth={1.75} />
          Forward
        </Button>
        <Button variant="outline" disabled={index === 0} onClick={() => moveLayer(layer.id, -1)}>
          <HugeiconsIcon icon={ArrowDown02Icon} size={16} strokeWidth={1.75} />
          Back
        </Button>
      </div>
      <FuseButton
        key={layer.id}
        className="mt-2 w-full"
        size="sm"
        label={layer.type === 'text' ? 'Delete text' : 'Delete image'}
        undoLabel="Keep it"
        doneLabel="Deleted"
        icon={<HugeiconsIcon icon={Delete02Icon} size={16} strokeWidth={1.75} />}
        commitOn="fuseEnd"
        undoWindow={2500}
        fuse="bottom"
        onCommit={() => removeLayer(layer.id)}
      />
    </section>
  )
}
