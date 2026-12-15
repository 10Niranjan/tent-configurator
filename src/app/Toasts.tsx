import { useEffect } from 'react'
import SwipeToast from '@/components/bits/SwipeToast'
import { useDesign } from './design-store'
import { showToast, useUi } from './ui-store'

export function Toasts() {
  const toast = useUi((s) => s.toast)
  const saved = useDesign((s) => s.saved)

  useEffect(() => {
    if (saved === 'saved-without-images') {
      showToast(
        "Your images are too big to keep in this browser",
        'Colors, text and positions are saved. After a refresh, the images need uploading again.',
      )
    } else if (saved === 'not-saved') {
      showToast("This browser isn't saving your design", 'It may be in private mode. Keep this tab open until you add it to the cart.')
    }
  }, [saved])

  if (!toast) return null
  return (
    <SwipeToast
      key={toast.id}
      title={toast.title}
      description={toast.description}
      duration={toast.description ? 8000 : 5000}
      closeButton
      // Above the tool tabs on phones.
      className="max-md:data-[inline=false]:bottom-[calc(5rem+env(safe-area-inset-bottom))]!"
      onClose={() => useUi.setState((s) => (s.toast?.id === toast.id ? { toast: null } : s))}
    />
  )
}
