import { useUi } from './ui-store'

// Two short ticks per corner, set off the trim line the way crop marks sit on a print proof.
const CROP_MARKS = [
  'top-0 right-[calc(100%+6px)] h-px w-4',
  'bottom-[calc(100%+6px)] left-0 h-4 w-px',
  'top-0 left-[calc(100%+6px)] h-px w-4',
  'right-0 bottom-[calc(100%+6px)] h-4 w-px',
  'right-[calc(100%+6px)] bottom-0 h-px w-4',
  'top-[calc(100%+6px)] left-0 h-4 w-px',
  'bottom-0 left-[calc(100%+6px)] h-px w-4',
  'top-[calc(100%+6px)] right-0 h-4 w-px',
]

export function Stage() {
  const view = useUi((s) => s.view)

  return (
    <main className="grid place-items-center overflow-hidden bg-proof [container-type:size] [grid-area:stage]">
      {view === '2d' ? (
        <div className="relative size-[min(100cqw_-_6rem,100cqh_-_6rem)]">
          {CROP_MARKS.map((mark) => (
            <span key={mark} aria-hidden="true" className={`absolute bg-ink ${mark}`} />
          ))}
          <p className="absolute top-[calc(100%+8px)] left-8 text-xs text-ink">
            Print layout, 8 × 8 ft canopy
          </p>
        </div>
      ) : (
        <p className="text-ink">3D view</p>
      )}
    </main>
  )
}
