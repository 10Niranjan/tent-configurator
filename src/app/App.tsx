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
    <div className="shell h-dvh">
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
