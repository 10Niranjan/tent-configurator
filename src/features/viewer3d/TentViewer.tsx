import {
  CameraControls,
  Environment,
  Lightformer,
  useGLTF,
  useProgress,
} from '@react-three/drei'
import { Canvas, type ThreeEvent, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Box3, DoubleSide, Mesh, NeutralToneMapping, type Object3D, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { select, useSize } from '@/app/design-store'
import { useUi } from '@/app/ui-store'
import { partAt } from '@/core/geometry'
import { canopyTent, SIZE_IDS, SIZES, type SizeId } from '@/products/canopy-tent/definition'
import { LoadingBar } from './LoadingBar'
import { provideSnapshots } from './snapshots'
import { useFabric } from './use-fabric'

const VIEWS = Object.fromEntries(canopyTent.cameraViews.map((view) => [view.id, view.position]))

// Every size is framed for the largest tent, so switching sizes shows the real difference
// instead of zooming each tent to fill the view.
const FRAME = Math.max(...SIZE_IDS.map((id) => SIZES[id].width))

/** `mini` is the corner preview: no camera controls and no clicks, it only shows the design. */
export default function TentViewer({ mini = false }: { mini?: boolean }) {
  const size = useSize()

  useEffect(() => {
    for (const id of SIZE_IDS) useGLTF.preload(SIZES[id].model, false)
  }, [])

  return (
    <div className="relative size-full">
      <Canvas
        dpr={[1, 2]}
        frameloop="demand"
        shadows
        camera={{ fov: 32, position: [6, 4, 7] }}
        gl={{ toneMapping: NeutralToneMapping }}
      >
        <Studio />
        <Suspense fallback={null}>
          <Tent size={size} mini={mini} />
        </Suspense>
      </Canvas>
      <ModelProgress label={mini ? 'Loading 3D' : `Loading the ${SIZES[size].label} tent`} />
    </div>
  )
}

function Tent({ size, mini }: { size: SizeId; mini: boolean }) {
  const { scene } = useGLTF(SIZES[size].model, false)

  useLayoutEffect(() => {
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      node.castShadow = true
      // The roof is a single sheet, so with the default side it throws no shadow from above.
      for (const material of [node.material].flat()) material.shadowSide = DoubleSide
    })
  }, [scene])

  const showPrint = useFabric(scene, size)

  const fit = useMemo(() => {
    const box = new Box3().setFromObject(scene)
    const extent = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    // Only the footprint is corrected. The 6.5 ft file is the 5 ft geometry, and scaling it
    // evenly would make it taller than the 8 ft tent, so every model keeps its authored height.
    const spread = SIZES[size].width / Math.max(extent.x, extent.z)
    return {
      scale: [spread, 1, spread] as const,
      offset: [-center.x, -box.min.y, -center.z] as const,
      width: SIZES[size].width,
      height: extent.y,
    }
  }, [scene, size])

  useSnapshots(showPrint, fit)
  useSettle(scene, fit.height)

  return (
    <>
      <group scale={fit.scale}>
        <primitive
          object={scene}
          position={fit.offset}
          onClick={mini ? undefined : (e: ThreeEvent<MouseEvent>) => pickPart(e, size)}
          onPointerMove={mini ? undefined : (e: ThreeEvent<PointerEvent>) => hoverPart(e, size)}
          onPointerOut={mini ? undefined : (e: ThreeEvent<PointerEvent>) => setCursor(e, '')}
        />
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[FRAME * 6, FRAME * 6]} />
        <shadowMaterial opacity={0.22} />
      </mesh>
      <CameraRig width={fit.width} height={fit.height} enabled={!mini} />
    </>
  )
}

let settled = false

/**
 * The app's one unprompted motion: the first time a tent appears, its canopy drops onto the
 * frame. Size changes and reduced motion skip it.
 */
function useSettle(scene: Object3D, height: number) {
  const invalidate = useThree((s) => s.invalidate)

  useLayoutEffect(() => {
    const fabric = scene.getObjectByName('fabric')
    if (settled || !fabric || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rest = fabric.position.y
    const drop = height * 0.35
    const begin = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min((now - begin) / 700, 1)
      fabric.position.y = rest + drop * (1 - t) ** 3
      invalidate()
      if (t < 1) frame = requestAnimationFrame(step)
      // Marked only once it lands, so StrictMode's first, cancelled run doesn't use it up.
      else settled = true
    }
    fabric.position.y = rest + drop
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      fabric.position.y = rest
    }
  }, [scene, height, invalidate])
}

const SHOTS = [
  { view: 'front', label: 'Front' },
  { view: 'orbit', label: 'Three-quarter' },
]
const SHOT_WIDTH = 1200
const SHOT_HEIGHT = 900

/** Pictures for the PDF, drawn with their own camera so the customer's view doesn't move. */
function useSnapshots(showPrint: () => () => void, fit: { width: number; height: number }) {
  const gl = useThree((s) => s.gl)
  const world = useThree((s) => s.scene)

  useEffect(
    () =>
      provideSnapshots(() => {
        const restore = showPrint()
        const size = gl.getSize(new Vector2())
        const ratio = gl.getPixelRatio()
        gl.setPixelRatio(1)
        gl.setSize(SHOT_WIDTH, SHOT_HEIGHT, false)

        const camera = new PerspectiveCamera(32, SHOT_WIDTH / SHOT_HEIGHT, 0.1, 100)
        // Framed for this tent alone, unlike the viewer, so each picture is as large as it can be.
        const target = new Vector3(0, fit.height * 0.4, 0)
        const distance = Math.max(fit.width, fit.height) * 2.65
        const shots = SHOTS.map(({ view, label }) => {
          camera.position.fromArray(VIEWS[view]).setLength(distance).add(target)
          camera.lookAt(target)
          gl.render(world, camera)
          return { label, image: toJpeg(gl.domElement) }
        })

        gl.setPixelRatio(ratio)
        gl.setSize(size.x, size.y, false)
        restore()
        return shots
      }),
    [gl, world, showPrint, fit],
  )
}

// The canvas is see-through where the stage shows; on paper it gets a light grey behind the tent.
function toJpeg(canvas: HTMLCanvasElement) {
  const out = document.createElement('canvas')
  out.width = canvas.width
  out.height = canvas.height
  const ctx = out.getContext('2d')!
  ctx.fillStyle = '#E8EAED'
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(canvas, 0, 0)
  return out.toDataURL('image/jpeg', 0.9)
}

// The nearest hit decides: a click that lands on the frame first doesn't select the fabric behind it.
function partUnder(e: ThreeEvent<PointerEvent | MouseEvent>, size: SizeId) {
  e.stopPropagation()
  const material = (e.object as Mesh).material
  if (!e.uv || [material].flat()[0]?.name !== 'fabric_Mat') return null
  return partAt(SIZES[size].outlines, e.uv.x, e.uv.y)
}

function pickPart(e: ThreeEvent<MouseEvent>, size: SizeId) {
  // A click at the end of an orbit drag isn't a pick.
  if (e.delta > 4) return
  const part = partUnder(e, size)
  if (part) {
    select(part)
    useUi.setState({ colorTarget: null })
  }
}

function hoverPart(e: ThreeEvent<PointerEvent>, size: SizeId) {
  setCursor(e, partUnder(e, size) ? 'pointer' : '')
}

function setCursor(e: ThreeEvent<PointerEvent>, cursor: string) {
  const canvas = e.nativeEvent.target
  if (canvas instanceof HTMLElement) canvas.style.cursor = cursor
}

function CameraRig({ width, height, enabled }: { width: number; height: number; enabled: boolean }) {
  const controls = useRef<CameraControls>(null)
  const view = useUi((s) => s.camera)
  const firstMove = useRef(true)
  const userMoved = useRef(false)
  const reach = Math.max(FRAME, height)

  useEffect(() => {
    const c = controls.current
    if (!c) return
    if (userMoved.current) {
      userMoved.current = false
      return
    }
    const distance = reach * 2.6
    const [x, y, z] = VIEWS[view]
    const target = height * 0.42
    c.setBoundary(new Box3(new Vector3(-width, 0, -width), new Vector3(width, height, width)))
    c.setLookAt(x * distance, target + y * distance, z * distance, 0, target, 0, !firstMove.current)
    firstMove.current = false
  }, [view, width, height, reach])

  return (
    <CameraControls
      ref={controls}
      makeDefault
      enabled={enabled}
      minDistance={reach * 1.1}
      maxDistance={reach * 5}
      maxPolarAngle={Math.PI / 2 - 0.06}
      smoothTime={0.35}
      onStart={() => {
        // Dragging leaves the preset view, so the picker should read "Orbit" without the
        // camera jumping back to the orbit preset.
        if (useUi.getState().camera === 'orbit') return
        userMoved.current = true
        useUi.setState({ camera: 'orbit' })
      }}
    />
  )
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[2, 8, 3]}
        intensity={1.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={6}
      >
        <orthographicCamera attach="shadow-camera" args={[-3, 3, 3, -3, 0.5, 20]} />
      </directionalLight>
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 12, 1]} />
        <Lightformer form="rect" intensity={1.1} position={[-6, 2, 4]} rotation-y={Math.PI / 3} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} position={[6, 2, -4]} rotation-y={-Math.PI / 1.5} scale={[8, 4, 1]} />
      </Environment>
    </>
  )
}

function ModelProgress({ label }: { label: string }) {
  const { active, progress } = useProgress()
  return active ? <LoadingBar label={label} progress={progress} /> : null
}
