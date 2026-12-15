import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { openCartPreview, useCheckout } from './shop'
import { downloadSummary, useSummary } from './summary'

const money = (cents: number, currency: string) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency, maximumFractionDigits: 0 })

/** Opened on its own, the designer shows the cart request it would have sent to the shop. */
export function CartPreview() {
  const preview = useCheckout((s) => s.preview)
  const open = useCheckout((s) => s.previewOpen)
  const making = useSummary((s) => s.making)
  if (!preview) return null
  const { request, quote } = preview
  const titleOf = (id: number) =>
    quote.lines.find((line) => line.variantId === id && !line.quantity)?.label ??
    (quote.lines.some((line) => line.variantId === id) ? 'Customization fee, $1 each' : `Variant ${id}`)

  return (
    <Sheet open={open} onOpenChange={openCartPreview}>
      <SheetContent className="gap-0 bg-white data-[side=right]:max-sm:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b p-5">
          <SheetTitle>Added to the cart preview</SheetTitle>
          <SheetDescription className="text-ink-muted">
            Inside the shop, this request goes to Shopify’s <code className="text-ink">/cart/add.js</code>. Opened on
            its own, the designer shows it here instead.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5 [scrollbar-width:thin]">
          <ol className="space-y-4">
            {request.items.map((item) => (
              <li key={item.id} className="border-b border-dashed border-rule pb-4 last:border-0">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{titleOf(item.id)}</span>
                  <span className="shrink-0 text-ink-muted tabular-nums">× {item.quantity}</span>
                </div>
                <p className="text-xs text-ink-muted">Variant {item.id}</p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                  {Object.entries(item.properties).map(([key, value]) => (
                    <div key={key} className="contents">
                      <dt className={key.startsWith('_') ? 'text-ink-muted' : 'font-medium'}>{key}</dt>
                      <dd className="break-all">{value}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs text-ink-muted">
            Properties starting with “_” are kept on the order but hidden from the customer.
          </p>

          <details className="mt-5 rounded-md border">
            <summary className="cursor-pointer px-3 py-2 text-xs font-medium">The request as sent</summary>
            <pre className="overflow-x-auto border-t bg-paper p-3 text-xs leading-relaxed">
              {`POST /cart/add.js\n${JSON.stringify(request, null, 2)}`}
            </pre>
          </details>
        </div>

        <div className="border-t bg-paper p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-ink-muted">Shopify will charge</span>
            <span className="text-display font-semibold font-stretch-condensed">{money(quote.total, quote.currency)}</span>
          </div>
          <Button variant="outline" className="mt-3 w-full" disabled={making} onClick={downloadSummary}>
            {making ? 'Making the PDF' : 'Download the production PDF'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
