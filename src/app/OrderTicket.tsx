import { useEffect, type ReactNode } from 'react'
import Counter from '@/components/bits/Counter'
import GlideSelect from '@/components/bits/GlideSelect'
import JellyRadio from '@/components/bits/JellyRadio'
import TearTicket from '@/components/bits/TearTicket'
import { Button } from '@/components/ui/button'
import { canopyTent, SIZE_IDS } from '@/products/canopy-tent/definition'
import { setOption, useConfig } from './design-store'
import { retryPrice, usePrice, watchPrice } from './price-store'
import { embedded } from '@/services/embed'
import { addToCart, openCartPreview, useCheckout } from './shop'

// Short enough for three chips across the sidebar; the full names are on the price lines.
const FRAMES = [
  { value: 'standard', label: 'Steel' },
  { value: 'canopy', label: 'Canopy only' },
  { value: 'light-up', label: 'Light-up' },
]

const choicesOf = (id: string) => canopyTent.options.find((o) => o.id === id)?.choices ?? []

/** A choice is off when picking it would complete one of the product's unavailable combinations. */
function blocked(id: string, value: string, options: Record<string, string>) {
  return canopyTent.unavailable.some(
    (rule) =>
      rule.when[id]?.includes(value) &&
      Object.entries(rule.when).every(([key, values]) => key === id || values.includes(options[key])),
  )
}

export function OrderTicket() {
  const { options } = useConfig()
  useEffect(watchPrice, [])

  const wallSelect = (id: 'sideWalls' | 'halfWalls', label: string) => (
    <Field label={label}>
      <GlideSelect
        ariaLabel={label}
        className="w-full"
        menuWidth={264}
        value={options[id]}
        onChange={(value) => setOption(id, value)}
        options={choicesOf(id).map((choice) => ({ ...choice, disabled: blocked(id, choice.value, options) }))}
      />
    </Field>
  )

  return (
    <aside aria-labelledby="order-title" className="flex min-h-0 flex-col overflow-hidden border-l bg-white [grid-area:order] max-md:border-l-0">
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-5 [scrollbar-width:thin]">
        <h2 id="order-title" className="text-base font-semibold">
          Your order
        </h2>
        <Field label="Size in feet">
          <JellyRadio
            ariaLabel="Size in feet"
            items={SIZE_IDS.map((id) => ({ value: id, label: id.replaceAll('x', ' × ') }))}
            value={options.size}
            onChange={(value) => setOption('size', value)}
            swell={0.1}
            className="-ml-[var(--jr-pad-x)]"
          />
        </Field>
        <Field label="Frame">
          <JellyRadio
            ariaLabel="Frame"
            items={FRAMES}
            value={options.frame}
            onChange={(value) => setOption('frame', value)}
            swell={0.1}
            className="-ml-[var(--jr-pad-x)]"
          />
        </Field>
        {wallSelect('sideWalls', 'Side walls')}
        {wallSelect('halfWalls', 'Half walls')}
        {/* The reason shows only while one side of a rule is picked, so some choices are greyed out. */}
        {canopyTent.unavailable
          .filter((rule) => Object.entries(rule.when).some(([key, values]) => values.includes(options[key])))
          .map((rule) => (
            <p key={rule.reason} className="mt-2 text-xs text-ink-muted">
              {rule.reason}
            </p>
          ))}
      </div>

      {/* The options scroll on short screens; the total never does. */}
      <div className="border-t bg-paper px-5 pt-4 pb-5">
        <PriceTicket />
        <CartButton />
      </div>
    </aside>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="mb-1.5 text-xs font-medium text-ink-muted">{label}</p>
      {children}
    </div>
  )
}

const WIDTH = 264
const STUB = 64
const LINE = 22
const NOTE = 16

const money = (cents: number, currency: string) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency, maximumFractionDigits: 0 })

function PriceTicket() {
  const { status, quote, problem } = usePrice()
  const added = useCheckout((s) => s.status === 'added')
  const lines = quote?.lines ?? []
  const stale = status === 'loading'
  const failed = status === 'refused' || status === 'offline'
  // The ticket's shape is drawn for a fixed size, so its height follows the number of lines.
  const body = failed || !quote ? 96 : 40 + lines.reduce((h, line) => h + LINE + (line.note ? NOTE : 0), 0)

  return (
    <section aria-label="Price">
      <TearTicket
        orientation="vertical"
        width={WIDTH}
        height={body + STUB}
        stubSize={STUB}
        radius={6}
        holes={14}
        holeSize={5}
        notch={3}
        tilt={false}
        rotate={0}
        disabled
        // Tearing is the receipt for a successful add to cart, not something to do by hand.
        torn={added}
        background="#FFFFFF"
        stubBackground="#E8EAED"
        color="#1E2A3B"
        borderColor="#D6D9DE"
        // The stub is what gets read out, so its name carries the amount.
        ariaLabel={quote && !failed ? `Total ${money(quote.total, quote.currency)}` : 'Total not available'}
        stub={
          <div className="flex h-full items-center justify-between px-4">
            <span className="text-ink-muted">Total</span>
            {quote && !failed ? (
              <Counter
                value={quote.total / 100}
                format={{ style: 'currency', currency: quote.currency, maximumFractionDigits: 0 }}
                fontSize={28}
                fontWeight={600}
                intro={false}
                motionBlur={false}
                className="font-stretch-condensed"
              />
            ) : (
              <span className="text-display font-semibold text-ink-muted font-stretch-condensed">—</span>
            )}
          </div>
        }
      >
        <div className="flex h-full flex-col px-4 pt-3" aria-busy={stale}>
          <p className="text-xs text-ink-muted">Job ticket</p>
          {failed ? (
            <div className="mt-2">
              <p className="text-xs text-error" role="alert">
                {problem}
              </p>
              {status === 'offline' ? (
                <button
                  type="button"
                  onClick={retryPrice}
                  className="mt-1.5 text-xs font-medium underline underline-offset-2 hover:text-ink-muted"
                >
                  Try again
                </button>
              ) : null}
            </div>
          ) : quote ? (
            <ul className={`mt-1.5 transition-opacity ${stale ? 'opacity-50' : ''}`}>
              {lines.map((line) => (
                <li key={line.id}>
                  <div className="flex h-[22px] items-baseline justify-between gap-3">
                    <span className="truncate">{line.label}</span>
                    <span className="shrink-0 tabular-nums">
                      {line.amount ? money(line.amount, quote.currency) : 'Included'}
                    </span>
                  </div>
                  {line.note ? <p className="-mt-0.5 h-4 truncate text-xs text-ink-muted">{line.note}</p> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-ink-muted">Working out the price</p>
          )}
        </div>
      </TearTicket>
    </section>
  )
}

function CartButton() {
  const ready = usePrice((s) => s.status === 'ready')
  const status = useCheckout((s) => s.status)
  if (status === 'added' && !embedded) {
    return (
      <Button size="lg" variant="outline" className="mt-3 w-full" onClick={() => openCartPreview()}>
        See the cart request
      </Button>
    )
  }
  return (
    <Button size="lg" className="mt-3 w-full" disabled={!ready || status !== 'idle'} onClick={addToCart}>
      {status === 'adding' ? 'Adding to cart' : status === 'added' ? 'In the cart' : 'Add to cart'}
    </Button>
  )
}
