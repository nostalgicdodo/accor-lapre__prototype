import {
  canRedo,
  canUndo,
  createHistory,
  execute,
  garmentColourIds,
  printAreaIds,
  printAreaSizePoints,
  redo,
  serializeDesignFile,
  tShirt,
  undo,
  type CommandInput,
  type CommandName,
  type Design,
  type GarmentColourId,
  type PrintAreaId,
  type SavedDesign,
} from "@accor-lapre/core"
import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { designsApi } from "../designs-api.ts"
import { useAutosave, type SaveState } from "../editor/autosave.ts"
import {
  createDesignCanvas,
  type CanvasLayerSnapshot,
  type CanvasObjectSnapshot,
  type CanvasSceneSnapshot,
  type CanvasTextStyleSnapshot,
  type DesignCanvas,
} from "../editor/design-canvas.ts"
import { AddLayerPanel } from "../editor/add-layer-panel.tsx"
import { LayerList, selectWholeGroups } from "../editor/layer-list.tsx"
import { AppearancePanel } from "../editor/appearance-panel.tsx"
import { TextStylePanel } from "../editor/text-style-panel.tsx"
import { downloadFile } from "../download.ts"
import type { Route } from "./+types/editor"

const designFileName = (name: string) => `${name.replace(/[\\/:*?"<>|]/g, "-").trim() || "design"}.lapre.json`

declare global {
  interface Window {
    accorEditor?: {
      readonly design: () => Design
      readonly canvasLayers: () => ReadonlyArray<CanvasLayerSnapshot>
      readonly canvasObjects: () => ReadonlyArray<CanvasObjectSnapshot>
      readonly canvasScene: () => CanvasSceneSnapshot
      readonly canvasTextStyles: () => ReadonlyArray<CanvasTextStyleSnapshot>
    }
  }
}

const ZOOM = 0.5
const MARGIN_POINTS = 72
const sameIds = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((id, index) => id === b[index])
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
const saveStateLabels: Readonly<Record<SaveState, string>> = {
  saved: "All changes saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  failed: "Saving failed, retrying on the next change",
}

export const clientLoader = ({ params }: Route.ClientLoaderArgs) => designsApi.get(params.designId)

export default function EditorRoute({ loaderData }: Route.ComponentProps) {
  return <Editor key={loaderData.id} stored={loaderData} />
}

function Editor({ stored }: { readonly stored: SavedDesign }) {
  const [history, setHistory] = useState(() => createHistory(stored.design))
  const [selectedLayerIds, setSelectedLayerIds] = useState<ReadonlyArray<string>>([])
  const [printArea, setPrintArea] = useState<PrintAreaId>("front")
  const printAreaRef = useRef(printArea)
  printAreaRef.current = printArea
  const selectedIdsRef = useRef<ReadonlyArray<string>>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<DesignCanvas | null>(null)
  const historyRef = useRef(history)
  historyRef.current = history
  const selectLayers = useCallback((layerIds: ReadonlyArray<string>) => {
    const layers = historyRef.current.present.printAreas[printAreaRef.current]
    const next = selectWholeGroups(layers, layerIds)
    setSelectedLayerIds((current) => (sameIds(current, next) ? current : next))
  }, [])
  const { saveState, settle } = useAutosave(stored.id, history.present, () => canvasRef.current?.thumbnail() ?? null)
  const navigate = useNavigate()

  const dispatch = useCallback(<N extends CommandName>(name: N, input: CommandInput<N>) => {
    setHistory((current) => execute(current, name, input))
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const element = document.createElement("canvas")
    container.replaceChildren(element)
    const designCanvas = createDesignCanvas(element, {
      onSelect: selectLayers,
      onTransform: (transforms) => dispatch("transformLayers", { printArea: printAreaRef.current, transforms }),
      onTextEdited: (layerId, text) => dispatch("setLayerText", { printArea: printAreaRef.current, layerId, text }),
    })
    canvasRef.current = designCanvas
    if (import.meta.env.DEV) {
      window.accorEditor = {
        design: () => historyRef.current.present,
        canvasLayers: designCanvas.snapshot,
        canvasObjects: designCanvas.objectSnapshot,
        canvasScene: designCanvas.sceneSnapshot,
        canvasTextStyles: designCanvas.textStyleSnapshot,
      }
    }
    return () => {
      canvasRef.current = null
      delete window.accorEditor
      void designCanvas.dispose()
      container.replaceChildren()
    }
  }, [dispatch, selectLayers])

  const design = history.present
  const layers = design.printAreas[printArea]
  const selectedLayers = layers.filter((layer) => selectedLayerIds.includes(layer.id))
  const selectedLayer = selectedLayers.length === 1 ? selectedLayers[0] : undefined
  const selectedIds = selectedLayers.map(({ id }) => id)
  const selectedKey = selectedIds.join(",")
  selectedIdsRef.current = selectedIds

  useEffect(() => {
    const size = printAreaSizePoints(printArea)
    canvasRef.current?.render({
      widthPoints: size.width,
      heightPoints: size.height,
      zoom: ZOOM,
      marginPoints: MARGIN_POINTS,
      background: tShirt.colours[design.garmentColour].hex,
      layers,
      selectedLayerIds: selectedKey === "" ? [] : selectedKey.split(","),
    })
  }, [design, printArea, layers, selectedKey])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key !== "Delete" && event.key !== "Backspace") || isTyping(event.target)) return
      const layerIds = selectedIdsRef.current
      if (layerIds.length === 0) return
      event.preventDefault()
      dispatch("deleteLayers", { printArea: printAreaRef.current, layerIds })
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [dispatch])

  const addLayer = (add: (layerId: string) => void) => {
    const layerId = crypto.randomUUID()
    add(layerId)
    setSelectedLayerIds([layerId])
  }
  const addText = () => addLayer((layerId) => dispatch("addTextLayer", { printArea, layerId, text: "Your text" }))

  const exportDesign = () =>
    downloadFile(designFileName(stored.name), serializeDesignFile({ name: stored.name, design }))

  return (
    <>
    <header style={{ display: "flex", gap: 16, alignItems: "baseline", marginBottom: 16 }}>
      <Link
        to="/"
        onClick={async (event) => {
          event.preventDefault()
          await settle()
          await navigate("/")
        }}
      >
        My designs
      </Link>
      <h1 style={{ fontSize: 20, margin: 0 }}>{stored.name}</h1>
      <span role="status">{saveStateLabels[saveState]}</span>
      <button type="button" onClick={exportDesign}>
        Download Design file
      </button>
    </header>
    <main style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
      <div ref={containerRef} aria-label={`${tShirt.printAreas[printArea].label} Print Area`} />
      <aside style={{ display: "grid", gap: 12, minWidth: 240 }}>
        <div role="group" aria-label="Print Area" style={{ display: "flex", gap: 8 }}>
          {printAreaIds.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === printArea}
              onClick={() => {
                canvasRef.current?.commitEditing()
                setPrintArea(id)
                setSelectedLayerIds([])
              }}
            >
              {tShirt.printAreas[id].label}
            </button>
          ))}
        </div>
        <label>
          Garment Colour{" "}
          <select
            value={design.garmentColour}
            onChange={(event) =>
              dispatch("setGarmentColour", { garmentColour: event.currentTarget.value as GarmentColourId })
            }
          >
            {garmentColourIds.map((id) => (
              <option key={id} value={id}>
                {tShirt.colours[id].name}
              </option>
            ))}
          </select>
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={addText}>
            Add text
          </button>
          <button type="button" onClick={() => setHistory(undo)} disabled={!canUndo(history)}>
            Undo
          </button>
          <button type="button" onClick={() => setHistory(redo)} disabled={!canRedo(history)}>
            Redo
          </button>
        </div>
        <AddLayerPanel
          onAddImage={(image) => addLayer((layerId) => dispatch("addImageLayer", { printArea, layerId, ...image }))}
          onAddShape={(shape) => addLayer((layerId) => dispatch("addShapeLayer", { printArea, layerId, shape }))}
          onAddIcon={(icon) => addLayer((layerId) => dispatch("addVectorLayer", { printArea, layerId, ...icon }))}
        />
        <LayerList
          printArea={printArea}
          layers={layers}
          selectedLayerIds={selectedIds}
          onSelect={selectLayers}
          dispatch={dispatch}
        />
        {selectedLayer?.kind === "text" && (
          <form
            key={`${selectedLayer.id}:${selectedLayer.text}`}
            onSubmit={(event) => {
              event.preventDefault()
              const text = new FormData(event.currentTarget).get("text")
              if (typeof text === "string") {
                dispatch("setLayerText", { printArea, layerId: selectedLayer.id, text })
              }
            }}
            onBlur={(event) => event.currentTarget.requestSubmit()}
          >
            <label>
              Text <input name="text" defaultValue={selectedLayer.text} />
            </label>
          </form>
        )}
        {selectedLayer && (
          <AppearancePanel
            layer={selectedLayer}
            onFill={(fill) => dispatch("setLayerFill", { printArea, layerId: selectedLayer.id, fill })}
            onOpacity={(opacity) => dispatch("setLayerOpacity", { printArea, layerId: selectedLayer.id, opacity })}
          />
        )}
        {selectedLayer?.kind === "text" && (
          <TextStylePanel
            layer={selectedLayer}
            onStyle={(style) => dispatch("styleTextLayer", { printArea, layerId: selectedLayer.id, ...style })}
          />
        )}
      </aside>
    </main>
    </>
  )
}
