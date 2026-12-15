import { useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Mesh, MeshStandardMaterial, type Object3D, SRGBColorSpace } from 'three'
import { useConfig } from '@/app/design-store'
import { useUi } from '@/app/ui-store'
import { renderDesign } from '@/core/render'
import type { Configuration } from '@/core/types'
import { canopyTent, SIZES, type SizeId } from '@/products/canopy-tent/definition'
import { familyFor, imageFor, useMediaVersion } from '@/services/media'
import { drawPartMap } from './partMap'

const PRINT = 2048

function materials(scene: Object3D) {
  const found = new Map<string, MeshStandardMaterial>()
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return
    for (const material of [node.material].flat()) {
      if (material instanceof MeshStandardMaterial) found.set(material.name, material)
    }
  })
  return found
}

function canvasTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  // glTF UVs put v = 0 at the top of the image, the same way the print is drawn.
  texture.flipY = false
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function paint(print: CanvasTexture, config: Configuration, size: SizeId) {
  const ctx = (print.image as HTMLCanvasElement).getContext('2d')!
  renderDesign(ctx, PRINT, config, {
    outlines: SIZES[size].outlines,
    image: (layer) => imageFor(config.assets, layer),
    family: familyFor,
    gaps: true,
  })
  print.needsUpdate = true
}

/**
 * Prints the design onto the tent: the flat print image becomes the fabric's color map (its
 * normal map stays, so seams and folds still show), and the underside and frame follow the
 * options. With Debug on, the part map is shown instead.
 */
export function useFabric(scene: Object3D, size: SizeId) {
  const config = useConfig()
  const media = useMediaVersion()
  const debug = useUi((s) => s.debug)
  const invalidate = useThree((s) => s.invalidate)
  const found = useMemo(() => materials(scene), [scene])

  const print = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = PRINT
    return canvasTexture(canvas)
  }, [])
  useEffect(() => () => print.dispose(), [print])

  // A drag changes the design on every pointer move; the print is redrawn at most once a frame,
  // always from the newest design.
  const latest = useRef<{ config: Configuration; size: SizeId } | null>(null)
  const frame = useRef(0)
  useEffect(() => {
    latest.current = { config, size }
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      paint(print, latest.current!.config, latest.current!.size)
      invalidate()
    })
  }, [config, size, media, print, invalidate])
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  const partMap = useMemo(
    () => (debug ? canvasTexture(drawPartMap(canopyTent.parts, SIZES[size].outlines)) : null),
    [debug, size],
  )
  useEffect(() => () => partMap?.dispose(), [partMap])

  useEffect(() => {
    const fabric = found.get('fabric_Mat')
    if (!fabric) return
    fabric.map = partMap ?? print
    fabric.needsUpdate = true
    invalidate()
  }, [found, print, partMap, invalidate])

  const baseColor = config.baseColor
  const frameOption = config.options.frame
  useEffect(() => {
    found.get('Inner_fabric')?.color.set(baseColor)
    const metal = found.get('Metal_mat')
    if (metal) {
      // "Canopy only" ships without legs, so the frame is shown as a ghost for scale.
      const ghost = frameOption === 'canopy'
      metal.transparent = ghost
      metal.opacity = ghost ? 0.18 : 1
      metal.depthWrite = !ghost
      metal.emissive.set(frameOption === 'light-up' ? '#FFE3A3' : '#000000')
      metal.emissiveIntensity = frameOption === 'light-up' ? 0.9 : 1
      metal.needsUpdate = true
      scene.traverse((node) => {
        if (node instanceof Mesh && node.material === metal) node.castShadow = !ghost
      })
    }
    invalidate()
  }, [found, scene, baseColor, frameOption, invalidate])

  // For pictures of the tent: puts the newest design on the fabric right now, even while Debug is
  // showing the part map, and returns a function that puts things back.
  return useCallback(() => {
    paint(print, latest.current!.config, latest.current!.size)
    const fabric = found.get('fabric_Mat')
    const shown = fabric?.map ?? null
    if (fabric) fabric.map = print
    return () => {
      if (fabric) fabric.map = shown
      invalidate()
    }
  }, [found, print, invalidate])
}
