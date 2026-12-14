import { Cancel01Icon, ImageUpload01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useId, useState } from 'react'
import { placeAsset, removeAsset, updateLayer, useConfig, useDesign } from '@/app/design-store'
import { uploadFiles } from '@/app/upload-files'
import { findLayer } from '@/core/configuration'
import { canopyTent } from '@/products/canopy-tent/definition'
import { LayerArrange } from './LayerArrange'
import { Scrub } from './Scrub'

export function UploadsPanel() {
  const config = useConfig()
  const partId = useDesign((s) => s.part)
  const layerId = useDesign((s) => s.layer)
  const [over, setOver] = useState(false)
  const inputId = useId()
  const found = layerId ? findLayer(config, layerId) : null
  const image = found?.layer.type === 'image' ? found.layer : null
  const partLabel = canopyTent.parts.find((p) => p.id === partId)?.label.toLowerCase()
  const assets = Object.entries(config.assets)

  return (
    <>
      <label
        htmlFor={inputId}
        data-over={over || undefined}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          void uploadFiles(e.dataTransfer.files)
        }}
        className="mt-4 flex cursor-pointer flex-col items-center gap-1 rounded-md border border-dashed border-ink/40 bg-paper px-4 py-6 text-center hover:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-magenta data-over:border-magenta data-over:bg-white"
      >
        <HugeiconsIcon icon={ImageUpload01Icon} size={22} strokeWidth={1.75} />
        <span className="font-medium">Choose files or drop them here</span>
        <span className="text-xs text-ink-muted">
          JPG, PNG or SVG, up to 10 MB. They go on the {partLabel}, or wherever you drop them on the sheet.
        </span>
        <input
          id={inputId}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.svg,image/jpeg,image/png,image/svg+xml"
          className="sr-only"
          onChange={(e) => {
            void uploadFiles([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </label>

      {image && found ? (
        <section className="mt-6 border-t pt-4" aria-label="Selected image">
          <h3 className="truncate font-medium">{config.assets[image.assetId]?.name ?? 'Image'}</h3>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Scrub
              label="Width"
              suffix="%"
              min={2}
              max={200}
              value={Math.round(image.width * 100)}
              onChange={(v) => updateLayer(image.id, { width: v / 100 })}
            />
          </div>
          <LayerArrange layer={image} index={found.index} count={config.parts[found.partId].layers.length} />
        </section>
      ) : null}

      {assets.length ? (
        <section className="mt-6 border-t pt-4">
          <h3 className="text-xs font-medium text-ink-muted">Your files</h3>
          <p className="mt-1 text-xs text-ink-muted">Click one to place it again on the {partLabel}.</p>
          <ul className="mt-2 grid grid-cols-3 gap-2">
            {assets.map(([id, asset]) => (
              <li key={id} className="group relative">
                <button
                  type="button"
                  onClick={() => placeAsset(id)}
                  title={asset.name}
                  className="block aspect-square w-full overflow-hidden rounded-xs bg-paper ring-1 ring-rule hover:ring-ink"
                >
                  {asset.src ? (
                    <img src={asset.src} alt={asset.name} className="size-full object-contain p-1" draggable={false} />
                  ) : (
                    <span className="grid size-full place-items-center p-1 text-xs text-ink-muted">Upload again</span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${asset.name} and everything using it`}
                  title="Remove"
                  onClick={() => removeAsset(id)}
                  className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border bg-white opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={12} strokeWidth={2} />
                </button>
                <span className="mt-1 block truncate text-xs text-ink-muted">{asset.name}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  )
}
