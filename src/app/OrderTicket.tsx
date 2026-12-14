import JellyRadio from '@/components/bits/JellyRadio'
import { Button } from '@/components/ui/button'
import { SIZE_IDS } from '@/products/canopy-tent/definition'
import { setOption, useSize } from './design-store'
import { useUi } from './ui-store'

export function OrderTicket() {
  const view = useUi((s) => s.view)
  const size = useSize()
  const previewLabel = view === '2d' ? '3D preview' : '2D layout'

  return (
    <aside aria-labelledby="order-title" className="flex flex-col border-l bg-white [grid-area:order]">
      <button
        type="button"
        onClick={() => useUi.setState({ view: view === '2d' ? '3d' : '2d' })}
        aria-label={`Show the ${previewLabel} full size`}
        className="m-4 mb-0 grid aspect-[4/3] place-items-center rounded-md bg-paper text-xs text-ink-muted transition-colors hover:bg-paper-deep"
      >
        {previewLabel}
      </button>

      <div className="flex-1 p-5">
        <h2 id="order-title" className="text-base font-semibold">
          Your order
        </h2>
        <p className="mt-1 text-ink-muted">Frame and walls go here, each with its price.</p>

        <p className="mt-5 text-xs font-medium text-ink-muted">
          Size in feet
        </p>
        <JellyRadio
          ariaLabel="Size in feet"
          items={SIZE_IDS.map((id) => ({ value: id, label: id.replaceAll('x', ' × ') }))}
          value={size}
          onChange={(value) => setOption('size', value)}
          swell={0.1}
          className="-ml-[var(--jr-pad-x)]"
        />
      </div>

      <div className="border-t border-dashed border-proof p-5">
        <div className="flex items-baseline justify-between">
          <span className="text-ink-muted">Total</span>
          <span className="text-display font-semibold font-stretch-condensed text-ink-muted">—</span>
        </div>
        <Button size="lg" className="mt-4 w-full" disabled>
          Add to cart
        </Button>
      </div>
    </aside>
  )
}
