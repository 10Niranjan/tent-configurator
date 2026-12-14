import { MinusSignIcon, PlusSignIcon, RedoIcon, UndoIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import type { ComponentProps } from 'react'
import ElasticSlider from '@/components/bits/ElasticSlider'
import RubberSegment from '@/components/bits/RubberSegment'
import SquishSwitch from '@/components/bits/SquishSwitch'
import WarmTooltip, { WarmTooltipGroup } from '@/components/bits/WarmTooltip'
import { Button } from '@/components/ui/button'
import { canopyTent } from '@/products/canopy-tent/definition'
import { redo, undo, useDesign } from './design-store'
import { useUi } from './ui-store'

const ZOOM_MIN = 25
const ZOOM_MAX = 400
const ZOOM_STEP = 25

const isMac = navigator.userAgent.includes('Mac')
const UNDO_KEYS = isMac ? '⌘Z' : 'Ctrl+Z'
const REDO_KEYS = isMac ? '⇧⌘Z' : 'Ctrl+Y'

const CAMERA_VIEWS = canopyTent.cameraViews.map(({ id, label }) => ({ value: id, label }))

function setZoom(zoom: number) {
  useUi.setState({ zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) })
}

export function BottomBar() {
  const zoom = useUi((s) => s.zoom)
  const debug = useUi((s) => s.debug)
  const view = useUi((s) => s.view)
  const camera = useUi((s) => s.camera)
  const canUndo = useDesign((s) => s.history.past.length > 0)
  const canRedo = useDesign((s) => s.history.future.length > 0)

  return (
    <WarmTooltipGroup>
      <div className="flex items-center gap-1 border-t bg-paper px-2 py-1.5 [grid-area:bar]">
        <IconButton label="Undo" keys={UNDO_KEYS} icon={UndoIcon} disabled={!canUndo} onClick={undo} />
        <IconButton label="Redo" keys={REDO_KEYS} icon={RedoIcon} disabled={!canRedo} onClick={redo} />

        {view === '3d' ? (
          <RubberSegment
            aria-label="Camera"
            size="sm"
            items={CAMERA_VIEWS}
            value={camera}
            onChange={(value) => useUi.setState({ camera: value })}
            className="mx-auto"
          />
        ) : (
          <div className="mx-auto flex items-center gap-1">
            <IconButton label="Zoom out" icon={MinusSignIcon} onClick={() => setZoom(zoom - ZOOM_STEP)} />
            <ElasticSlider
              ariaLabel="Zoom"
              value={zoom}
              startingValue={ZOOM_MIN}
              maxValue={ZOOM_MAX}
              isStepped
              stepSize={5}
              onChange={setZoom}
              formatValue={(value) => `${value}%`}
              leftIcon={null}
              rightIcon={null}
              valuePosition="none"
              thickness={4}
              activeThickness={8}
              style={{ width: 160 }}
            />
            <IconButton label="Zoom in" icon={PlusSignIcon} onClick={() => setZoom(zoom + ZOOM_STEP)} />
            <output className="w-11 text-right text-xs text-ink-muted" aria-label="Zoom level">
              {zoom}%
            </output>
            <Button variant="ghost" size="sm" onClick={() => setZoom(100)}>
              Fit
            </Button>
          </div>
        )}

        <SquishSwitch
          label="Debug"
          checked={debug}
          onChange={(on) => useUi.setState({ debug: on })}
          className="pr-2 text-xs font-medium"
        />
      </div>
    </WarmTooltipGroup>
  )
}

type IconButtonProps = ComponentProps<typeof Button> & {
  label: string
  icon: IconSvgElement
  keys?: string
}

function IconButton({ label, icon, keys, ...props }: IconButtonProps) {
  return (
    <WarmTooltip content={label} shortcut={keys}>
      <Button variant="ghost" size="icon" aria-label={label} {...props}>
        <HugeiconsIcon icon={icon} strokeWidth={1.75} />
      </Button>
    </WarmTooltip>
  )
}
