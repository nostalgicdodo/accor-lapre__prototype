import type { Layer } from "./design.ts"

export type Layers = ReadonlyArray<Layer>
export type RestackTarget = "forward" | "backward" | "front" | "back"

const duplicateOffset = 18

export const withWholeGroups = (layers: Layers, layerIds: ReadonlyArray<string>): ReadonlySet<string> => {
  const given = new Set(layerIds)
  const groups = new Set(layers.flatMap((layer) => (given.has(layer.id) && layer.groupId !== null ? [layer.groupId] : [])))
  return new Set(
    layers.flatMap((layer) => (given.has(layer.id) || (layer.groupId !== null && groups.has(layer.groupId)) ? [layer.id] : [])),
  )
}

const insertAt = (layers: Layers, index: number, inserted: Layers): Layers => [
  ...layers.slice(0, index),
  ...inserted,
  ...layers.slice(index),
]

const unitSize = (layers: Layers, start: number, step: 1 | -1): number => {
  const first = layers[start]
  if (first === undefined) return 0
  if (first.groupId === null) return 1
  let size = 1
  while (layers[start + step * size]?.groupId === first.groupId) size += 1
  return size
}

export const restackLayers = (layers: Layers, layerIds: ReadonlyArray<string>, to: RestackTarget): Layers => {
  const moving = withWholeGroups(layers, layerIds)
  const moved = layers.filter(({ id }) => moving.has(id))
  if (moved.length === 0) return layers
  const rest = layers.filter(({ id }) => !moving.has(id))
  const below = (index: number) => layers.slice(0, index).filter(({ id }) => !moving.has(id)).length
  const index = (() => {
    switch (to) {
      case "front":
        return rest.length
      case "back":
        return 0
      case "forward": {
        const base = below(layers.findLastIndex(({ id }) => moving.has(id)))
        return base + unitSize(rest, base, 1)
      }
      case "backward": {
        const base = below(layers.findIndex(({ id }) => moving.has(id)))
        return base - unitSize(rest, base - 1, -1)
      }
    }
  })()
  return insertAt(rest, index, moved)
}

export const groupLayers = (layers: Layers, layerIds: ReadonlyArray<string>, groupId: string): Layers => {
  if (!layerIds.every((layerId) => layers.some(({ id }) => id === layerId))) return layers
  const members = withWholeGroups(layers, layerIds)
  if (members.size < 2) return layers
  const grouped = layers.flatMap((layer) => (members.has(layer.id) ? [{ ...layer, groupId }] : []))
  const top = layers.findLastIndex(({ id }) => members.has(id))
  const rest = layers.filter(({ id }) => !members.has(id))
  return insertAt(rest, top + 1 - grouped.length, grouped)
}

export const ungroupLayers = (layers: Layers, layerIds: ReadonlyArray<string>): Layers => {
  const members = withWholeGroups(layers, layerIds)
  return layers.map((layer) => (members.has(layer.id) && layer.groupId !== null ? { ...layer, groupId: null } : layer))
}

export const duplicateLayers = (
  layers: Layers,
  layerIds: ReadonlyArray<string>,
  newLayerIds: ReadonlyArray<string>,
): Layers => {
  const copying = new Set(layerIds)
  const originals = layers.filter(({ id }) => copying.has(id))
  const used = new Set(layers.map(({ id }) => id))
  const fresh = new Set(newLayerIds)
  if (originals.length === 0 || newLayerIds.length !== layerIds.length || originals.length !== layerIds.length) return layers
  if (fresh.size !== newLayerIds.length || newLayerIds.some((id) => used.has(id))) return layers
  const newIdOf = new Map(layerIds.map((layerId, index) => [layerId, newLayerIds[index]!]))
  const copiedGroups = new Map<string, string>()
  const copies = originals.map((layer) => {
    const id = newIdOf.get(layer.id)!
    const groupId = layer.groupId === null ? null : (copiedGroups.get(layer.groupId) ?? `${layer.groupId}:${id}`)
    if (layer.groupId !== null && groupId !== null) copiedGroups.set(layer.groupId, groupId)
    return { ...layer, id, groupId, left: layer.left + duplicateOffset, top: layer.top + duplicateOffset }
  })
  return insertAt(layers, layers.findLastIndex(({ id }) => copying.has(id)) + 1, copies)
}

export const deleteLayers = (layers: Layers, layerIds: ReadonlyArray<string>): Layers => {
  const deleting = new Set(layerIds)
  return layers.filter(({ id }) => !deleting.has(id))
}

export const updateLayers = (layers: Layers, layerIds: ReadonlyArray<string>, update: (layer: Layer) => Layer): Layers => {
  const updating = new Set(layerIds)
  return layers.map((layer) => (updating.has(layer.id) ? update(layer) : layer))
}
