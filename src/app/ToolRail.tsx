import { ImageUpload01Icon, Layers01Icon, PaintBucketIcon, TextFontIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { cn } from 'cn'
import { useRef, type KeyboardEvent } from 'react'
import { useUi, type Tool } from './ui-store'

const TOOLS: { id: Tool; label: string; icon: IconSvgElement; hint: string }[] = [
  {
    id: 'uploads',
    label: 'Uploads',
    icon: ImageUpload01Icon,
    hint: 'Add your logo or artwork. JPG, PNG or SVG, up to 10 MB each.',
  },
  {
    id: 'text',
    label: 'Text',
    icon: TextFontIcon,
    hint: 'Add a line of text, then choose its font, size and color.',
  },
  {
    id: 'color',
    label: 'Color',
    icon: PaintBucketIcon,
    hint: 'Set the fabric color for one part, all the valances or the whole canopy.',
  },
  {
    id: 'layers',
    label: 'Layers',
    icon: Layers01Icon,
    hint: 'Everything placed on the selected part, from front to back.',
  },
]

const STEP: Record<string, (i: number) => number> = {
  ArrowDown: (i) => (i + 1) % TOOLS.length,
  ArrowUp: (i) => (i - 1 + TOOLS.length) % TOOLS.length,
  Home: () => 0,
  End: () => TOOLS.length - 1,
}

export function ToolRail() {
  const active = useUi((s) => s.tool)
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
      className="flex flex-col border-r bg-paper pt-1 [grid-area:rail]"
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
            onClick={() => useUi.setState({ tool: tool.id })}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={cn(
              'relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-muted transition-colors hover:text-ink focus-visible:outline-offset-[-2px]',
              selected &&
                'text-magenta before:absolute before:inset-y-3 before:left-0 before:w-0.5 before:bg-magenta hover:text-magenta',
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
  const tool = TOOLS.find((t) => t.id === active) ?? TOOLS[0]

  return (
    <section
      id="tool-panel"
      role="tabpanel"
      aria-labelledby={`tool-tab-${tool.id}`}
      className="overflow-y-auto border-r bg-white p-5 [grid-area:panel]"
    >
      <h2 className="text-base font-semibold">{tool.label}</h2>
      <p className="mt-1 text-ink-muted">{tool.hint}</p>
    </section>
  )
}
