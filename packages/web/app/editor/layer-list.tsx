import { withWholeGroups, type CommandInput, type CommandName, type Layer, type PrintAreaId } from "@accor-lapre/core"
import { shapeLabels } from "./add-layer-panel.tsx"

export const layerLabel = (layer: Layer) => {
  switch (layer.kind) {
    case "text":
      return layer.text || "(empty text)"
    case "image":
      return "Image"
    case "shape":
      return shapeLabels[layer.shape]
    case "vector":
      return layer.name
  }
}

export const selectWholeGroups = (layers: ReadonlyArray<Layer>, layerIds: ReadonlyArray<string>) => {
  const selected = withWholeGroups(layers, layerIds)
  const known = new Set(layers.map(({ id }) => id))
  return [...layers.flatMap(({ id }) => (selected.has(id) ? [id] : [])), ...layerIds.filter((id) => !known.has(id))]
}

export type Dispatch = <N extends CommandName>(name: N, input: CommandInput<N>) => void

export function LayerList({
  printArea,
  layers,
  selectedLayerIds,
  onSelect,
  dispatch,
}: {
  readonly printArea: PrintAreaId
  readonly layers: ReadonlyArray<Layer>
  readonly selectedLayerIds: ReadonlyArray<string>
  readonly onSelect: (layerIds: ReadonlyArray<string>) => void
  readonly dispatch: Dispatch
}) {
  const selected = new Set(selectedLayerIds)
  const selectedLayers = layers.filter(({ id }) => selected.has(id))
  const layerIds = selectedLayers.map(({ id }) => id)
  const none = layerIds.length === 0
  const restack = (to: CommandInput<"restackLayers">["to"]) => dispatch("restackLayers", { printArea, layerIds, to })
  const duplicate = () => {
    const newLayerIds = layerIds.map(() => crypto.randomUUID())
    dispatch("duplicateLayers", { printArea, layerIds, newLayerIds })
    onSelect(newLayerIds)
  }

  return (
    <>
      <div role="group" aria-label="Selection" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button
          type="button"
          disabled={layerIds.length < 2}
          onClick={() => dispatch("groupLayers", { printArea, layerIds, groupId: crypto.randomUUID() })}
        >
          Group
        </button>
        <button
          type="button"
          disabled={!selectedLayers.some(({ groupId }) => groupId !== null)}
          onClick={() => dispatch("ungroupLayers", { printArea, layerIds })}
        >
          Ungroup
        </button>
        <button type="button" disabled={none} onClick={() => restack("forward")}>
          Bring forward
        </button>
        <button type="button" disabled={none} onClick={() => restack("backward")}>
          Send backward
        </button>
        <button type="button" disabled={none} onClick={() => restack("front")}>
          Bring to front
        </button>
        <button type="button" disabled={none} onClick={() => restack("back")}>
          Send to back
        </button>
        <button type="button" disabled={none} onClick={duplicate}>
          Duplicate
        </button>
        <button type="button" disabled={none} onClick={() => dispatch("deleteLayers", { printArea, layerIds })}>
          Delete
        </button>
      </div>
      <ul aria-label="Layers" style={{ margin: 0, paddingLeft: 16, listStyle: "none" }}>
        {[...layers].reverse().map((layer) => {
          const label = layerLabel(layer)
          return (
            <li key={layer.id} style={{ display: "flex", gap: 4, paddingLeft: layer.groupId === null ? 0 : 16 }}>
              <button
                type="button"
                aria-pressed={selected.has(layer.id)}
                onClick={(event) => {
                  const toggled = selected.has(layer.id)
                    ? layerIds.filter((id) => !withWholeGroups(layers, [layer.id]).has(id))
                    : [...layerIds, layer.id]
                  onSelect(selectWholeGroups(layers, event.shiftKey ? toggled : [layer.id]))
                }}
                style={{ flex: 1, textAlign: "left", opacity: layer.hidden ? 0.5 : 1 }}
              >
                {label}
              </button>
              <label>
                <input
                  type="checkbox"
                  aria-label={`Hide ${label}`}
                  checked={layer.hidden}
                  onChange={() => dispatch("setLayersHidden", { printArea, layerIds: [layer.id], hidden: !layer.hidden })}
                />{" "}
                Hide
              </label>
              <label>
                <input
                  type="checkbox"
                  aria-label={`Lock ${label}`}
                  checked={layer.locked}
                  onChange={() => dispatch("setLayersLocked", { printArea, layerIds: [layer.id], locked: !layer.locked })}
                />{" "}
                Lock
              </label>
            </li>
          )
        })}
      </ul>
    </>
  )
}
