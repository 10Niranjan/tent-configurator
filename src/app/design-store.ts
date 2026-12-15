import { create } from 'zustand'
import { createConfiguration, findLayer, restoreConfiguration } from '@/core/configuration'
import * as history from '@/core/history'
import type { Asset, Configuration, ImageLayer, Layer, TextLayer } from '@/core/types'
import { canopyTent, type SizeId } from '@/products/canopy-tent/definition'
import { loadDesign, saveDesign, type SaveResult } from '@/services/storage'

const product = canopyTent

interface DesignState {
  history: history.History<Configuration>
  /** The part the panels and new layers apply to. */
  part: string
  layer: string | null
  saved: SaveResult
}

export const useDesign = create<DesignState>(() => ({
  history: history.startHistory(restoreConfiguration(product, loadDesign()) ?? createConfiguration(product)),
  part: product.parts[0].id,
  layer: null,
  saved: 'saved',
}))

export const useConfig = () => useDesign((s) => s.history.present)
export const useSize = () => useDesign((s) => s.history.present.options.size) as SizeId

const newId = () => crypto.randomUUID().slice(0, 8)

// An id names one exact design (it goes on the order and the PDF), so an edit drops it. Undo
// brings back the earlier design together with its id.
function change(update: (config: Configuration) => Configuration) {
  useDesign.setState((s) => {
    const next = update(s.history.present)
    return { history: history.record(s.history, next === s.history.present ? next : { ...next, id: undefined }) }
  })
}

function changePart(config: Configuration, partId: string, update: (layers: Layer[]) => Layer[]): Configuration {
  const part = config.parts[partId]
  return { ...config, parts: { ...config.parts, [partId]: { ...part, layers: update(part.layers) } } }
}

function changeLayer(layerId: string, update: (layer: Layer) => Layer) {
  change((config) => {
    const found = findLayer(config, layerId)
    if (!found) return config
    return changePart(config, found.partId, (layers) => layers.map((l) => (l.id === layerId ? update(l) : l)))
  })
}

// Selection

export function select(part: string, layer: string | null = null) {
  useDesign.setState({ part, layer })
}

// Options and colours

export function setOption(id: string, value: string) {
  change((config) => (config.options[id] === value ? config : { ...config, options: { ...config.options, [id]: value } }))
}

/** The parts a part id or a group id such as "valances" stands for. */
export const partsOf = (target: string) => product.groups.find((g) => g.id === target)?.parts ?? [target]

/** `target` is a part id or a group id. "All parts" also recolours the seams. */
export function setColor(target: string, color: string) {
  const partIds = partsOf(target)
  change((config) => {
    const parts = { ...config.parts }
    for (const id of partIds) parts[id] = { ...parts[id], color }
    return { ...config, parts, baseColor: target === 'all' ? color : config.baseColor }
  })
}

/** Back to blank parts: no layers, the base colour. `target` is a part id or a group id. */
export function clearParts(target: string) {
  change((config) => {
    const parts = { ...config.parts }
    for (const id of partsOf(target)) parts[id] = { color: config.baseColor, layers: [] }
    return { ...config, parts }
  })
  keepSelectionValid()
}

// Layers. New layers go in the middle of the selected part, on top, and become selected.

function addLayer(layer: Layer, asset?: Asset) {
  const { part } = useDesign.getState()
  change((config) => {
    const next = changePart(config, part, (layers) => [...layers, layer])
    return asset && layer.type === 'image' ? { ...next, assets: { ...next.assets, [layer.assetId]: asset } } : next
  })
  useDesign.setState({ layer: layer.id })
}

/** `at` is a spot on the selected part, for files dropped onto the sheet. */
export function addImage(asset: Asset, at = { x: 0.5, y: 0.5 }) {
  const layer: ImageLayer = { id: newId(), type: 'image', assetId: newId(), ...at, width: 0.5, rotation: 0 }
  addLayer(layer, asset)
}

/** Places an already uploaded file again. */
export function placeAsset(assetId: string) {
  addLayer({ id: newId(), type: 'image', assetId, x: 0.5, y: 0.5, width: 0.5, rotation: 0 })
}

export function addText(text = 'Your text') {
  const layer: TextLayer = {
    id: newId(),
    type: 'text',
    text,
    font: product.fonts[0].name,
    size: 0.2,
    color: '#2D2926',
    bold: false,
    italic: false,
    align: 'center',
    x: 0.5,
    y: 0.5,
    rotation: 0,
  }
  addLayer(layer)
}

export function updateLayer(layerId: string, patch: Partial<Omit<ImageLayer, 'id' | 'type'>> | Partial<Omit<TextLayer, 'id' | 'type'>>) {
  changeLayer(layerId, (layer) => ({ ...layer, ...patch }) as Layer)
}

export function centerLayer(layerId: string) {
  updateLayer(layerId, { x: 0.5, y: 0.5 })
}

export function removeLayer(layerId: string) {
  change((config) => {
    const found = findLayer(config, layerId)
    return found ? changePart(config, found.partId, (layers) => layers.filter((l) => l.id !== layerId)) : config
  })
  if (useDesign.getState().layer === layerId) useDesign.setState({ layer: null })
}

/** One step forward (1) or back (-1) in its part's stack. */
export function moveLayer(layerId: string, step: 1 | -1) {
  change((config) => {
    const found = findLayer(config, layerId)
    if (!found) return config
    const to = found.index + step
    return changePart(config, found.partId, (layers) => {
      if (to < 0 || to >= layers.length) return layers
      const next = [...layers]
      ;[next[found.index], next[to]] = [next[to], next[found.index]]
      return next
    })
  })
}

/** Moves a layer onto another part, at a position on that part, keeping it on top. */
export function moveLayerToPart(layerId: string, partId: string, x: number, y: number) {
  change((config) => {
    const found = findLayer(config, layerId)
    if (!found || found.partId === partId) return config
    const moved = { ...found.layer, x, y }
    const removed = changePart(config, found.partId, (layers) => layers.filter((l) => l.id !== layerId))
    return changePart(removed, partId, (layers) => [...layers, moved])
  })
  useDesign.setState({ part: partId, layer: layerId })
}

/** Deletes an uploaded file and every layer that uses it. */
export function removeAsset(assetId: string) {
  change((config) => {
    const parts = Object.fromEntries(
      Object.entries(config.parts).map(([id, part]) => [
        id,
        { ...part, layers: part.layers.filter((l) => l.type !== 'image' || l.assetId !== assetId) },
      ]),
    )
    const assets = { ...config.assets }
    delete assets[assetId]
    return { ...config, parts, assets }
  })
  keepSelectionValid()
}

// History. Wrap drags and scrubs in beginGesture/endGesture so each is a single undo step.

export function beginGesture() {
  useDesign.setState((s) => ({ history: history.beginGesture(s.history) }))
}

export function endGesture() {
  useDesign.setState((s) => ({ history: history.endGesture(s.history) }))
}

export function undo() {
  useDesign.setState((s) => ({ history: history.undo(s.history) }))
  keepSelectionValid()
}

export function redo() {
  useDesign.setState((s) => ({ history: history.redo(s.history) }))
  keepSelectionValid()
}

function keepSelectionValid() {
  const { layer, history: h } = useDesign.getState()
  if (layer && !findLayer(h.present, layer)) useDesign.setState({ layer: null })
}

/** A change that isn't the customer's edit (settings from the shop page, an order id), so no undo step. */
export function adjust(update: (config: Configuration) => Configuration) {
  useDesign.setState((s) => ({ history: { ...s.history, present: update(s.history.present) } }))
}

export function saveNow(): SaveResult {
  save()
  return useDesign.getState().saved
}

/**
 * Saves the design under an id and returns it. A design that hasn't changed since it got one keeps
 * it, so its PDF matches its order; `fresh` asks for a new one anyway. A real backend would store
 * the design and hand the id back; this browser's storage stands in for it.
 */
export function stampDesign(fresh = false): Configuration {
  if (fresh || !useDesign.getState().history.present.id) {
    const id = `cfg_${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}`
    adjust((config) => ({ ...config, id }))
  }
  saveNow()
  return useDesign.getState().history.present
}

// Autosave. Writing a design with images in it takes a moment, so it waits for a pause in
// editing, and saves straight away when the page is closed.

let timer: ReturnType<typeof setTimeout> | undefined
const save = () => {
  clearTimeout(timer)
  timer = undefined
  const saved = saveDesign(useDesign.getState().history.present)
  if (saved !== useDesign.getState().saved) useDesign.setState({ saved })
}
useDesign.subscribe((state, previous) => {
  if (state.history.present === previous.history.present) return
  clearTimeout(timer)
  timer = setTimeout(save, 400)
})
addEventListener('pagehide', () => timer && save())
