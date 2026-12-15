import RubberSegment from '@/components/bits/RubberSegment'
import { Button } from '@/components/ui/button'
import { SIZES } from '@/products/canopy-tent/definition'
import { embedded } from '@/services/embed'
import { useSize } from './design-store'
import { saveAndClose } from './shop'
import { downloadSummary, useSummary } from './summary'
import { useUi, type View } from './ui-store'

const VIEWS = [
  { value: '2d', label: '2D' },
  { value: '3d', label: '3D' },
]

export function TopBar() {
  const view = useUi((s) => s.view)
  const size = useSize()
  const making = useSummary((s) => s.making)

  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b bg-paper px-4 py-2.5 [grid-area:top] max-md:px-3">
      <div className="flex items-baseline gap-2.5">
        <h1 className="text-sm font-semibold max-md:sr-only">Canopy tent</h1>
        <span className="text-xl leading-none font-semibold font-stretch-condensed">{SIZES[size].label}</span>
      </div>
      <RubberSegment
        aria-label="View"
        items={VIEWS}
        value={view}
        onChange={(value) => useUi.setState({ view: value as View })}
      />
      <div className="flex gap-2 justify-self-end">
        <Button variant="outline" disabled={making} onClick={downloadSummary}>
          <span className="max-md:hidden">{making ? 'Making the PDF' : 'Download PDF'}</span>
          <span className="md:hidden">{making ? 'Making PDF' : 'PDF'}</span>
        </Button>
        <Button variant="outline" onClick={saveAndClose}>
          {embedded ? 'Save and close' : 'Save'}
        </Button>
      </div>
    </header>
  )
}
