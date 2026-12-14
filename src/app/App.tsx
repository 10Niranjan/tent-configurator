import { BottomBar } from './BottomBar'
import { OrderTicket } from './OrderTicket'
import { Stage } from './Stage'
import { Toasts } from './Toasts'
import { ToolPanel, ToolRail } from './ToolRail'
import { TopBar } from './TopBar'
import { useShortcuts } from './use-shortcuts'

export default function App() {
  useShortcuts()
  return (
    <div className="shell h-dvh">
      <TopBar />
      <ToolRail />
      <ToolPanel />
      <Stage />
      <BottomBar />
      <OrderTicket />
      <Toasts />
    </div>
  )
}
