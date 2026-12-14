import { cn } from 'cn'
import { lazy, Suspense, type ReactNode } from 'react'
import { Editor2D } from '@/features/editor2d/Editor2D'
import { LoadingBar } from '@/features/viewer3d/LoadingBar'
import { useUi } from './ui-store'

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
      <div aria-hidden="true" className="border-l bg-white px-4 pt-4 [grid-area:preview]">
        <div className="aspect-[4/3]" />
      </div>
      <View big={view === '2d'} name="Print layout" onOpen={swap}>
        <Editor2D mini={view !== '2d'} />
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
        {children}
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
