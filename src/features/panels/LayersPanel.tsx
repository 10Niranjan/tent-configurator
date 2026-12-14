import { TextFontIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { select, useConfig, useDesign } from '@/app/design-store'
import AnimatedList from '@/components/bits/AnimatedList'
import { canopyTent } from '@/products/canopy-tent/definition'
import { LayerArrange } from './LayerArrange'

export function LayersPanel() {
  const config = useConfig()
  const partId = useDesign((s) => s.part)
  const layerId = useDesign((s) => s.layer)
  const partLabel = canopyTent.parts.find((p) => p.id === partId)?.label.toLowerCase()
  const layers = config.parts[partId]?.layers ?? []
  // Listed front to back, the way they stack on the fabric.
  const ordered = [...layers].reverse()
  const selectedIndex = ordered.findIndex((l) => l.id === layerId)
  const selected = layers.find((l) => l.id === layerId)

  if (!layers.length) {
    return (
      <p className="mt-1 text-ink-muted">
        Nothing on the {partLabel} yet. Add a logo from Uploads or a line from Text.
      </p>
    )
  }

  return (
    <>
      <p className="mt-1 text-ink-muted">On the {partLabel}, front first. Arrow keys move through the list.</p>
      <AnimatedList
        className="mt-3 -mx-1.5"
        theme="paper"
        frame={false}
        showGradients={false}
        selectOnHover={false}
        animation="fade"
        radius={6}
        gap={6}
        width="100%"
        maxHeight="none"
        accentColor="var(--color-magenta)"
        selectedIndex={selectedIndex}
        items={ordered.map((layer) => {
          const asset = layer.type === 'image' ? config.assets[layer.assetId] : undefined
          return {
            id: layer.id,
            image: asset?.src || undefined,
            icon: layer.type === 'text' ? <HugeiconsIcon icon={TextFontIcon} size={18} strokeWidth={1.75} /> : undefined,
            title: layer.type === 'text' ? layer.text || 'Empty text' : (asset?.name ?? 'Image'),
            description: layer.type === 'text' ? `Text, ${layer.font}` : 'Image',
          }
        })}
        onItemSelect={(_, index) => select(partId, ordered[index].id)}
      />
      {selected ? (
        <LayerArrange layer={selected} index={layers.indexOf(selected)} count={layers.length} />
      ) : null}
    </>
  )
}
