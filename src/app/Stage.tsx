import { lazy, Suspense } from 'react'
import { Editor2D } from '@/features/editor2d/Editor2D'
import { LoadingBar } from '@/features/viewer3d/LoadingBar'
import { useUi } from './ui-store'

const TentViewer = lazy(() => import('@/features/viewer3d/TentViewer'))

export function Stage() {
  const view = useUi((s) => s.view)

  return (
    <main className="relative overflow-hidden bg-proof [grid-area:stage]">
      {view === '2d' ? (
        <Editor2D />
      ) : (
        <div className="absolute inset-0">
          <Suspense fallback={<LoadingBar label="Loading the 3D view" />}>
            <TentViewer />
          </Suspense>
        </div>
      )}
    </main>
  )
}
