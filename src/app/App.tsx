import { useEffect } from 'react'
import { BottomBar } from './BottomBar'
import { CartPreview } from './CartPreview'
import { OrderTicket } from './OrderTicket'
import { Stage } from './Stage'
import { Toasts } from './Toasts'
import { ToolPanel, ToolRail } from './ToolRail'
import { TopBar } from './TopBar'
import { watchShop } from './shop'
import { useShortcuts } from './use-shortcuts'

export default function App() {
  useShortcuts()
  useEffect(watchShop, [])
  return (
    <div className="shell h-dvh max-md:h-auto max-md:min-h-dvh max-md:pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <TopBar />
      <ToolRail />
      <ToolPanel />
      <Stage />
      <BottomBar />
      <OrderTicket />
      <Toasts />
      <CartPreview />
    </div>
  )
}
