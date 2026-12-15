import type Konva from 'konva'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Group, Layer, Line, Rect, Shape, Stage, Text, Transformer } from 'react-konva'
import {
  beginGesture,
  endGesture,
  moveLayerToPart,
  select,
  updateLayer,
  useConfig,
  useDesign,
  useSize,
} from '@/app/design-store'
import { uploadFiles } from '@/app/upload-files'
import { useUi, zoomTo } from '@/app/ui-store'
import { inkOn } from '@/core/color'
import { findLayer } from '@/core/configuration'
import { centroid, partAt, partFrame, toImage, toPart } from '@/core/geometry'
import { layerSize, renderDesign, type RenderSources } from '@/core/render'
import { canopyTent, SIZES } from '@/products/canopy-tent/definition'
import { familyFor, imageFor, useMediaVersion } from '@/services/media'

// Everything on the sheet is laid out in print pixels; the group scale turns them into screen pixels.
const PRINT = 2048
const MARGIN = 48
const MAGENTA = '#D4006F'
const INK = '#1E2A3B'

const labelOf = (id: string) => canopyTent.parts.find((p) => p.id === id)?.label ?? id

/** `mini` is the corner preview: the whole sheet, no zoom, no names or handles. */
export function Editor2D({ mini = false }: { mini?: boolean }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<Konva.Group>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  const proxies = useRef(new Map<string, Konva.Rect>())
  const [view, setView] = useState({ width: 0, height: 0 })
  const [hovered, setHovered] = useState<string | null>(null)
  const [pan, setPan] = useState({ x: 0, y: 0 })

  const config = useConfig()
  const size = useSize()
  const selectedPart = useDesign((s) => s.part)
  const selectedLayer = useDesign((s) => s.layer)
  const zoom = useUi((s) => (mini ? 100 : s.zoom))
  const margin = mini ? 10 : MARGIN
  const media = useMediaVersion()

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const observer = new ResizeObserver(() => setView({ width: box.clientWidth, height: box.clientHeight }))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const outlines = SIZES[size].outlines
  const frames = useMemo(
    () => Object.fromEntries(Object.entries(outlines).map(([id, outline]) => [id, partFrame(outline)])),
    [outlines],
  )
  const sources: RenderSources = useMemo(
    () => ({ outlines, image: (layer) => imageFor(config.assets, layer), family: familyFor }),
    // media: an image or font finished loading, so sizes and drawing change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [outlines, config.assets, media],
  )

  const sheet = Math.max(0, Math.min(view.width, view.height) - margin * 2) * (zoom / 100)
  const scale = sheet / PRINT
  const px = 1 / (scale || 1)
  // Panning stops once the sheet's edge, plus the margin, reaches the side of the view.
  const limit = (box: number) => Math.max(0, (sheet - box) / 2 + margin)
  const clampPan = (x: number, y: number) => ({
    x: Math.max(-limit(view.width), Math.min(limit(view.width), x)),
    y: Math.max(-limit(view.height), Math.min(limit(view.height), y)),
  })
  const offset = zoom > 100 ? clampPan(pan.x, pan.y) : { x: 0, y: 0 }
  const origin = { x: (view.width - sheet) / 2 + offset.x, y: (view.height - sheet) / 2 + offset.y }

  useEffect(() => {
    const transformer = transformerRef.current
    if (!transformer) return
    const node = selectedLayer ? proxies.current.get(selectedLayer) : undefined
    transformer.nodes(node ? [node] : [])
  })

  const toPrint = (clientX: number, clientY: number) => {
    const rect = boxRef.current!.getBoundingClientRect()
    return [(clientX - rect.left - origin.x) / sheet, (clientY - rect.top - origin.y) / sheet] as const
  }

  const setCursor = (cursor: string) => {
    const container = sheetRef.current?.getStage()?.container()
    if (container) container.style.cursor = cursor
  }

  const pickPart = (id: string) => {
    select(id)
    useUi.setState({ colorTarget: null })
  }

  const pickLayer = (partId: string, layerId: string, type: 'image' | 'text') => {
    select(partId, layerId)
    useUi.setState({ colorTarget: null, tool: type === 'text' ? 'text' : 'uploads' })
  }

  const editWording = (type: 'image' | 'text') => {
    if (type !== 'text') return
    useUi.setState({ tool: 'text', sheet: true })
    requestAnimationFrame(() => document.getElementById('text-wording')?.focus())
  }

  // A drag moves the layer within its part as it goes; letting go over another part moves it there.
  const dragLayer = (node: Konva.Node, done: boolean) => {
    const found = findLayer(useDesign.getState().history.present, node.id())
    if (!found) return
    const u = node.x() / PRINT
    const v = node.y() / PRINT
    const target = done ? partAt(outlines, u, v) : null
    if (target && target !== found.partId) {
      const [x, y] = toPart(frames[target], u, v)
      moveLayerToPart(found.layer.id, target, x, y)
    } else {
      const [x, y] = toPart(frames[found.partId], u, v)
      // Let go between parts, the layer would be clipped out of sight; keep its centre on its part.
      const keep = done && !target ? (n: number) => Math.min(1, Math.max(0, n)) : (n: number) => n
      updateLayer(found.layer.id, { x: keep(x), y: keep(y) })
    }
  }

  // The proxy's scale is folded back into the layer straight away, so the artwork resizes live
  // and the next transform step measures from the new size.
  const transformLayer = (node: Konva.Node) => {
    const found = findLayer(useDesign.getState().history.present, node.id())
    if (!found) return
    const factor = node.scaleX()
    node.scale({ x: 1, y: 1 })
    const frame = frames[found.partId]
    const [x, y] = toPart(frame, node.x() / PRINT, node.y() / PRINT)
    const rotation = ((((node.rotation() - frame.rotation + 180) % 360) + 360) % 360) - 180
    if (found.layer.type === 'text') updateLayer(found.layer.id, { x, y, rotation, size: found.layer.size * factor })
    else updateLayer(found.layer.id, { x, y, rotation, width: found.layer.width * factor })
  }

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault()
    if (e.evt.ctrlKey || e.evt.metaKey) zoomTo(zoom * (e.evt.deltaY > 0 ? 0.9 : 1.1))
    else if (zoom > 100) setPan(clampPan(offset.x - e.evt.deltaX, offset.y - e.evt.deltaY))
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const [u, v] = toPrint(e.clientX, e.clientY)
    const part = partAt(outlines, u, v)
    const at = part ? { part, ...pointOn(part, u, v) } : undefined
    void uploadFiles(e.dataTransfer.files, at)
  }
  const pointOn = (part: string, u: number, v: number) => {
    const [x, y] = toPart(frames[part], u, v)
    return { x, y }
  }

  const partIds = Object.keys(outlines).sort((a, b) => Number(a === selectedPart) - Number(b === selectedPart))

  return (
    <div
      ref={boxRef}
      className="absolute inset-0"
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      aria-label={`Print layout of the ${SIZES[size].label} canopy. Click a part to select it.`}
      role="img"
    >
      <Stage
        width={view.width}
        height={view.height}
        onWheel={onWheel}
        onClick={(e) => e.target === e.target.getStage() && select(selectedPart)}
      >
        <Layer>
          <Group
            ref={sheetRef}
            x={origin.x}
            y={origin.y}
            scaleX={scale}
            scaleY={scale}
            draggable={zoom > 100}
            dragBoundFunc={(pos) => {
              const p = clampPan(pos.x - (view.width - sheet) / 2, pos.y - (view.height - sheet) / 2)
              return { x: p.x + (view.width - sheet) / 2, y: p.y + (view.height - sheet) / 2 }
            }}
            onDragStart={(e) => (e.target as Konva.Node) === sheetRef.current && setCursor('grabbing')}
            onDragEnd={(e) => {
              // Layer drags bubble up here too; only the sheet itself pans.
              const target = e.target as Konva.Node
              if (target !== sheetRef.current) return
              setCursor('')
              setPan(clampPan(target.x() - (view.width - sheet) / 2, target.y() - (view.height - sheet) / 2))
            }}
          >
            <Shape
              listening={false}
              sceneFunc={(ctx) => renderDesign(ctx._context, PRINT, config, sources)}
            />

            {partIds.map((id) => {
              const selected = id === selectedPart
              const hover = id === hovered
              return (
                <Line
                  key={id}
                  points={outlines[id].points.map((p) => p * PRINT)}
                  closed
                  fill="rgba(0,0,0,0)"
                  stroke={selected ? MAGENTA : hover ? INK : 'rgba(30,42,59,0.55)'}
                  strokeWidth={selected ? 2 : hover ? 1.5 : 1}
                  dash={selected || hover ? undefined : [5, 4]}
                  strokeScaleEnabled={false}
                  onClick={() => pickPart(id)}
                  onTap={() => pickPart(id)}
                  onMouseEnter={() => {
                    setHovered(id)
                    setCursor('pointer')
                  }}
                  onMouseLeave={() => {
                    setHovered((h) => (h === id ? null : h))
                    setCursor('')
                  }}
                />
              )
            })}

            {partIds
              .filter((id) => !mini && !config.parts[id]?.layers.length)
              .map((id) => {
                const [cx, cy] = centroid(outlines[id].points)
                return (
                  <Text
                    key={id}
                    listening={false}
                    text={labelOf(id)}
                    x={cx * PRINT}
                    y={cy * PRINT}
                    width={300 * px}
                    offsetX={150 * px}
                    offsetY={7 * px}
                    align="center"
                    rotation={outlines[id].up}
                    fontSize={13 * px}
                    fontFamily="Archivo Variable"
                    fontStyle="500"
                    fill={inkOn(config.parts[id]?.color ?? config.baseColor)}
                    opacity={0.75}
                  />
                )
              })}

            {Object.entries(config.parts).flatMap(([partId, part]) =>
              part.layers.map((layer) => {
                const frame = frames[partId]
                if (!frame) return null
                const [u, v] = toImage(frame, layer.x, layer.y)
                const [w, h] = layerSize(layer, frame, PRINT, sources)
                return (
                  <Rect
                    key={layer.id}
                    id={layer.id}
                    ref={(node) => {
                      if (node) proxies.current.set(layer.id, node)
                      else proxies.current.delete(layer.id)
                    }}
                    x={u * PRINT}
                    y={v * PRINT}
                    width={w}
                    height={h}
                    offsetX={w / 2}
                    offsetY={h / 2}
                    rotation={frame.rotation + layer.rotation}
                    fill="rgba(0,0,0,0)"
                    stroke={layer.id === selectedLayer ? undefined : hovered === layer.id ? MAGENTA : undefined}
                    strokeWidth={1}
                    strokeScaleEnabled={false}
                    draggable
                    onMouseDown={() => pickLayer(partId, layer.id, layer.type)}
                    onTouchStart={() => pickLayer(partId, layer.id, layer.type)}
                    onMouseEnter={() => {
                      setHovered(layer.id)
                      setCursor('move')
                    }}
                    onMouseLeave={() => {
                      setHovered((h) => (h === layer.id ? null : h))
                      setCursor('')
                    }}
                    onDblClick={() => editWording(layer.type)}
                    onDblTap={() => editWording(layer.type)}
                    onDragStart={beginGesture}
                    onDragMove={(e) => dragLayer(e.target, false)}
                    onDragEnd={(e) => {
                      dragLayer(e.target, true)
                      endGesture()
                    }}
                  />
                )
              }),
            )}

            {mini ? null : <CropMarks px={px} />}
            <Text
              visible={!mini}
              listening={false}
              text={`Print layout, ${SIZES[size].label} canopy`}
              x={32 * px}
              y={PRINT + 10 * px}
              fontSize={12 * px}
              fontFamily="Archivo Variable"
              fill={INK}
            />
          </Group>

          <Transformer
            ref={transformerRef}
            visible={!mini}
            keepRatio
            flipEnabled={false}
            enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
            rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
            rotationSnapTolerance={4}
            rotateAnchorOffset={22}
            anchorSize={9}
            anchorCornerRadius={2}
            anchorStroke={MAGENTA}
            anchorFill="#fff"
            borderStroke={MAGENTA}
            borderStrokeWidth={1.5}
            boundBoxFunc={(before, after) => (Math.abs(after.width) < 8 || Math.abs(after.height) < 8 ? before : after)}
            onTransformStart={beginGesture}
            onTransform={(e) => transformLayer(e.target)}
            onTransformEnd={endGesture}
          />
        </Layer>
      </Stage>
    </div>
  )
}

// Two short ticks per corner, set off the trim line the way crop marks sit on a print proof.
function CropMarks({ px }: { px: number }) {
  const gap = 6 * px
  const tick = 16 * px
  const marks: number[][] = []
  for (const x of [0, PRINT]) {
    for (const y of [0, PRINT]) {
      const sx = x === 0 ? -1 : 1
      const sy = y === 0 ? -1 : 1
      marks.push([x + sx * gap, y, x + sx * (gap + tick), y], [x, y + sy * gap, x, y + sy * (gap + tick)])
    }
  }
  return marks.map((points) => (
    <Line key={points.join()} points={points} stroke={INK} strokeWidth={1} strokeScaleEnabled={false} listening={false} />
  ))
}
