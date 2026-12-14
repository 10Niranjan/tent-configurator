import { BottomBar } from './BottomBar'
import { OrderTicket } from './OrderTicket'
import { Stage } from './Stage'
import { ToolPanel, ToolRail } from './ToolRail'
import { TopBar } from './TopBar'

export default function App() {
  return (
    <div className="shell h-dvh">
      <TopBar />
      <ToolRail />
      <ToolPanel />
      <Stage />
      <BottomBar />
      <OrderTicket />
    </div>
  )
}
