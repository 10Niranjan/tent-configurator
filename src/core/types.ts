// Shapes shared by every product. Nothing here knows about tents: a product fills these in.

/** A part's outline on the print image, as flat [u, v, u, v, …] pairs from 0 to 1, v pointing down. */
export interface PartOutline {
  /** Clockwise degrees that turn upright text so it reads the right way up on the product. */
  up: number
  points: number[]
}

export interface PartDef {
  id: string
  label: string
  group: string
}

/** A shortcut that targets several parts at once, such as "All valances". */
export interface PartGroup {
  id: string
  label: string
  parts: string[]
}

export interface SizeDef {
  id: string
  label: string
  /** Real footprint in metres. Models are stretched to it, whatever size they were exported at. */
  width: number
  model: string
  outlines: Record<string, PartOutline>
}

export interface OptionDef {
  id: string
  label: string
  choices: { value: string; label: string }[]
  /** The first choice when left out. */
  default?: string
}

export interface CameraView {
  id: string
  label: string
  /** Camera position as a multiple of the viewing distance. +z is the front. */
  position: [number, number, number]
}

export interface ProductDefinition {
  id: string
  name: string
  parts: PartDef[]
  groups: PartGroup[]
  sizes: SizeDef[]
  options: OptionDef[]
  /**
   * Choices that can't be ordered together, so the UI can disable them. The price API keeps its
   * own copy of the rule and has the last word.
   */
  unavailable: { when: Record<string, string[]>; reason: string }[]
  /** Colour of the seams and gaps between parts, and of every part until it's changed. */
  baseColor: string
  /** Pantone Solid Coated names with their usual sRGB values. */
  pantone: Record<string, string>
  /** The colour chips shown first: Pantone names, or "White". */
  swatches: string[]
  /** `name` is what the customer sees and what a text layer stores; `family` is the CSS font family. */
  fonts: { name: string; family: string }[]
  cameraViews: CameraView[]
}

// The saved design. Layer positions and sizes are fractions of the part's box, not pixels, so a
// design keeps its layout when the customer switches to a size with a different print layout.

interface LayerBase {
  id: string
  x: number
  y: number
  rotation: number
}

export interface ImageLayer extends LayerBase {
  type: 'image'
  assetId: string
  width: number
}

export interface TextLayer extends LayerBase {
  type: 'text'
  text: string
  font: string
  size: number
  color: string
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
}

export type Layer = ImageLayer | TextLayer

export interface PartDesign {
  color: string
  layers: Layer[]
}

/** Uploaded files live here once; image layers point at them by id. */
export interface Asset {
  name: string
  mime: string
  src: string
}

export interface Configuration {
  version: 1
  id?: string
  productId: string
  options: Record<string, string>
  baseColor: string
  parts: Record<string, PartDesign>
  assets: Record<string, Asset>
}
