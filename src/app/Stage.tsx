import { cn } from 'cn'
import { Component, lazy, Suspense, type ReactNode } from 'react'
import { LoadingBar } from '@/features/viewer3d/LoadingBar'
import { useUi } from './ui-store'

// Both views load on their own, so the order ticket is usable before Konva and three.js arrive.
const Editor2D = lazy(() => import('@/features/editor2d/Editor2D').then((m) => ({ default: m.Editor2D })))
const TentViewer = lazy(() => import('@/features/viewer3d/TentViewer'))

/**
 * Both views stay mounted; switching only moves each one between the stage and the corner
 * preview, so neither the tent nor the sheet has to load again.
 */
export function Stage() {
  const view = useUi((s) => s.view)
  const swap = () => useUi.setState({ view: view === '2d' ? '3d' : '2d' })

  return (
    <main className="contents">
      <div aria-hidden="true" className="border-l bg-white px-4 pt-4 [grid-area:preview] max-md:border-t max-md:border-l-0">
        <div className="aspect-[4/3]" />
      </div>
      <View big={view === '2d'} name="Print layout" onOpen={swap}>
        <Suspense fallback={<LoadingBar label="Loading the print layout" />}>
          <Editor2D mini={view !== '2d'} />
        </Suspense>
      </View>
      <View big={view === '3d'} name="3D preview" onOpen={swap}>
        <Suspense fallback={<LoadingBar label="Loading the 3D view" />}>
          <TentViewer mini={view !== '3d'} />
        </Suspense>
      </View>
    </main>
  )
}

function View({ big, name, onOpen, children }: { big: boolean; name: string; onOpen: () => void; children: ReactNode }) {
  return (
    <section
      aria-label={name}
      className={cn(
        'relative overflow-hidden bg-proof',
        big ? '[grid-area:stage]' : 'm-4 mb-0 rounded-md [grid-area:preview]',
      )}
    >
      <div className="absolute inset-0" inert={!big}>
        <LoadFailed name={name}>{children}</LoadFailed>
      </div>
      {big ? null : (
        <button
          type="button"
          onClick={onOpen}
          className="group absolute inset-0 rounded-md text-left hover:ring-2 hover:ring-ink hover:ring-inset focus-visible:outline-offset-2"
        >
          <span className="absolute bottom-2 left-2 rounded-xs bg-white px-1.5 py-0.5 text-xs font-medium text-ink">
            {name}
          </span>
          <span className="sr-only">, show it full size</span>
        </button>
      )}
    </section>
  )
}

// A model or code file that doesn't arrive (offline, or a deploy replaced it) would otherwise
// blank the whole page. A reload is the only retry that works: React keeps a failed lazy import.
class LoadFailed extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    const { name } = this.props
    return (
      <div role="alert" className="grid h-full place-items-center p-4 text-center text-xs text-ink">
        <p>
          The {name[0].toLowerCase() + name.slice(1)} didn’t load.{' '}
          <button
            type="button"
            onClick={() => location.reload()}
            className="font-medium underline underline-offset-2 hover:text-ink-muted"
          >
            Reload the page
          </button>
        </p>
      </div>
    )
  }
}
