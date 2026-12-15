import { Cancel01Icon, ImageUpload01Icon, Layers01Icon, PaintBucketIcon, TextFontIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { cn } from 'cn'
import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ColorPanel } from '@/features/panels/ColorPanel'
import { LayersPanel } from '@/features/panels/LayersPanel'
import { TextPanel } from '@/features/panels/TextPanel'
import { UploadsPanel } from '@/features/panels/UploadsPanel'
import { useUi, type Tool } from './ui-store'

const TOOLS: { id: Tool; label: string; icon: IconSvgElement; panel: () => ReactNode }[] = [
  { id: 'uploads', label: 'Uploads', icon: ImageUpload01Icon, panel: UploadsPanel },
  { id: 'text', label: 'Text', icon: TextFontIcon, panel: TextPanel },
  { id: 'color', label: 'Color', icon: PaintBucketIcon, panel: ColorPanel },
  { id: 'layers', label: 'Layers', icon: Layers01Icon, panel: LayersPanel },
]

const STEP: Record<string, (i: number) => number> = {
  ArrowDown: (i) => (i + 1) % TOOLS.length,
  ArrowRight: (i) => (i + 1) % TOOLS.length,
  ArrowUp: (i) => (i - 1 + TOOLS.length) % TOOLS.length,
  ArrowLeft: (i) => (i - 1 + TOOLS.length) % TOOLS.length,
  Home: () => 0,
  End: () => TOOLS.length - 1,
}

export function ToolRail() {
  const active = useUi((s) => s.tool)
  const sheet = useUi((s) => s.sheet)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(e: KeyboardEvent, index: number) {
    const step = STEP[e.key]
    if (!step) return
    e.preventDefault()
    const next = step(index)
    useUi.setState({ tool: TOOLS[next].id })
    tabs.current[next]?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label="Tools"
      aria-orientation="vertical"
      // On phones the rail is a tab bar along the bottom edge.
      className="flex flex-col border-r bg-paper pt-1 [grid-area:rail] max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:flex-row max-md:border-t max-md:border-r-0 max-md:pt-0 max-md:pb-[env(safe-area-inset-bottom)]"
    >
      {TOOLS.map((tool, i) => {
        const selected = tool.id === active
        return (
          <button
            key={tool.id}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`tool-tab-${tool.id}`}
            aria-selected={selected}
            aria-controls="tool-panel"
            tabIndex={selected ? 0 : -1}
            // On phones, tapping the open tool again closes its sheet.
            onClick={() => useUi.setState({ tool: tool.id, sheet: !(selected && sheet) })}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-offset-[-2px] max-md:flex-1',
              selected &&
                'text-magenta before:absolute before:inset-y-3 before:left-0 before:w-0.5 before:bg-magenta hover:text-magenta max-md:before:inset-x-6 max-md:before:top-0 max-md:before:bottom-auto max-md:before:h-0.5 max-md:before:w-auto',
            )}
          >
            <HugeiconsIcon icon={tool.icon} size={20} strokeWidth={1.75} />
            {tool.label}
          </button>
        )
      })}
    </div>
  )
}

export function ToolPanel() {
  const active = useUi((s) => s.tool)
  const sheet = useUi((s) => s.sheet)
  const tool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]

  return (
    <section
      id="tool-panel"
      role="tabpanel"
      aria-labelledby={`tool-tab-${tool.id}`}
      className={cn(
        'overflow-y-auto border-r bg-white p-5 [scrollbar-width:thin] [grid-area:panel]',
        'max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:max-h-[45svh] max-md:border-t max-md:border-r-0 max-md:pt-3 max-md:shadow-[0_-6px_20px_rgb(30_42_59/0.12)]',
        !sheet && 'max-md:hidden',
      )}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{tool.label}</h2>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Close ${tool.label.toLowerCase()}`}
          className="-mr-2 md:hidden"
          onClick={() => useUi.setState({ sheet: false })}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.75} />
        </Button>
      </div>
      <tool.panel />
    </section>
  )
}
