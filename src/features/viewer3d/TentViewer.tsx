import {
  CameraControls,
  Environment,
  Lightformer,
  useGLTF,
  useProgress,
} from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  Box3,
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  type Object3D,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from 'three'
import { useSize } from '@/app/design-store'
import { useUi } from '@/app/ui-store'
import { canopyTent, SIZE_IDS, SIZES, type SizeId } from '@/products/canopy-tent/definition'
import { LoadingBar } from './LoadingBar'
import { drawPartMap } from './partMap'

const VIEWS = Object.fromEntries(canopyTent.cameraViews.map((view) => [view.id, view.position]))

// Every size is framed for the largest tent, so switching sizes shows the real difference
// instead of zooming each tent to fill the view.
const FRAME = Math.max(...SIZE_IDS.map((id) => SIZES[id].width))

export default function TentViewer() {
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
          <Tent size={size} />
        </Suspense>
      </Canvas>
      <ModelProgress label={`Loading the ${SIZES[size].label} tent`} />
    </div>
  )
}

function Tent({ size }: { size: SizeId }) {
  const { scene } = useGLTF(SIZES[size].model, false)

  useLayoutEffect(() => {
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      node.castShadow = true
      // The roof is a single sheet, so with the default side it throws no shadow from above.
      for (const material of [node.material].flat()) material.shadowSide = DoubleSide
    })
  }, [scene])

  useDebugMap(scene, size)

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

  return (
    <>
      <group scale={fit.scale}>
        <primitive object={scene} position={fit.offset} />
      </group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[FRAME * 6, FRAME * 6]} />
        <shadowMaterial opacity={0.22} />
      </mesh>
      <CameraRig width={fit.width} height={fit.height} />
    </>
  )
}

/** With Debug on, swaps the fabric's print for the part map; the original comes back after. */
function useDebugMap(scene: Object3D, size: SizeId) {
  const debug = useUi((s) => s.debug)
  const invalidate = useThree((s) => s.invalidate)

  useEffect(() => {
    if (!debug) return
    const fabric: MeshStandardMaterial[] = []
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      for (const material of [node.material].flat()) {
        if (material instanceof MeshStandardMaterial && material.name === 'fabric_Mat') fabric.push(material)
      }
    })
    const texture = new CanvasTexture(drawPartMap(canopyTent.parts, SIZES[size].outlines))
    texture.flipY = false
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 8
    const originals = new Map<MeshStandardMaterial, Texture | null>()
    for (const material of fabric) {
      originals.set(material, material.map)
      material.map = texture
    }
    invalidate()
    return () => {
      for (const [material, map] of originals) material.map = map
      texture.dispose()
      invalidate()
    }
  }, [debug, scene, size, invalidate])
}

function CameraRig({ width, height }: { width: number; height: number }) {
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
