import ScrubField, { type ScrubFieldProps } from '@/components/bits/ScrubField'
import { beginGesture, endGesture } from '@/app/design-store'

/** A scrub field whose whole drag is one undo step. */
export function Scrub(props: ScrubFieldProps) {
  return (
    <div
      onPointerDownCapture={() => {
        beginGesture()
        addEventListener('pointerup', endGesture, { once: true })
        addEventListener('pointercancel', endGesture, { once: true })
      }}
    >
      <ScrubField showDelta={false} showFill={false} {...props} />
    </div>
  )
}
