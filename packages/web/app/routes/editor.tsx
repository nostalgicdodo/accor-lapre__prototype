import {
  canRedo,
  canUndo,
  createHistory,
  execute,
  printAreaSizePoints,
  redo,
  serializeDesignFile,
  undo,
  type CommandInput,
  type CommandName,
  type Design,
  type PrintAreaId,
  type SavedDesign,
} from "@accor-lapre/core"
import { useCallback, useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { designsApi } from "../designs-api.ts"
import { useAutosave, type SaveState } from "../editor/autosave.ts"
import { createDesignCanvas, type CanvasLayerSnapshot, type DesignCanvas } from "../editor/design-canvas.ts"
import { downloadFile } from "../download.ts"
import type { Route } from "./+types/editor"

const designFileName = (name: string) => `${name.replace(/[\\/:*?"<>|]/g, "-").trim() || "design"}.lapre.json`

declare global {
  interface Window {
    accorEditor?: {
      readonly design: () => Design
      readonly canvasLayers: () => ReadonlyArray<CanvasLayerSnapshot>
    }
  }
}

const PRINT_AREA: PrintAreaId = "front"
const ZOOM = 0.5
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
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<DesignCanvas | null>(null)
  const historyRef = useRef(history)
  historyRef.current = history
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
      onSelect: setSelectedLayerId,
      onTransform: (layerId, transform) => dispatch("transformLayer", { printArea: PRINT_AREA, layerId, ...transform }),
      onTextEdited: (layerId, text) => dispatch("setLayerText", { printArea: PRINT_AREA, layerId, text }),
    })
    canvasRef.current = designCanvas
    if (import.meta.env.DEV) {
      window.accorEditor = { design: () => historyRef.current.present, canvasLayers: designCanvas.snapshot }
    }
    return () => {
      canvasRef.current = null
      delete window.accorEditor
      void designCanvas.dispose()
      container.replaceChildren()
    }
  }, [dispatch])

  const design = history.present
  const layers = design.printAreas[PRINT_AREA]
  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId)

  useEffect(() => {
    const size = printAreaSizePoints(PRINT_AREA)
    canvasRef.current?.render({
      widthPoints: size.width,
      heightPoints: size.height,
      zoom: ZOOM,
      background: design.garmentColour,
      layers,
      selectedLayerId: selectedLayer?.id ?? null,
    })
  }, [design, layers, selectedLayer])

  const addText = () => {
    const layerId = crypto.randomUUID()
    dispatch("addTextLayer", { printArea: PRINT_AREA, layerId, text: "Your text" })
    setSelectedLayerId(layerId)
  }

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
      <div ref={containerRef} aria-label="Front Print Area" style={{ border: "1px dashed #888" }} />
      <aside style={{ display: "grid", gap: 12, minWidth: 240 }}>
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
        <ul aria-label="Layers" style={{ margin: 0, paddingLeft: 16 }}>
          {[...layers].reverse().map((layer) => (
            <li key={layer.id}>
              <button
                type="button"
                aria-pressed={layer.id === selectedLayer?.id}
                onClick={() => setSelectedLayerId(layer.id)}
              >
                {layer.text || "(empty text)"}
              </button>
            </li>
          ))}
        </ul>
        {selectedLayer && (
          <form
            key={`${selectedLayer.id}:${selectedLayer.text}`}
            onSubmit={(event) => {
              event.preventDefault()
              const text = new FormData(event.currentTarget).get("text")
              if (typeof text === "string") {
                dispatch("setLayerText", { printArea: PRINT_AREA, layerId: selectedLayer.id, text })
              }
            }}
            onBlur={(event) => event.currentTarget.requestSubmit()}
          >
            <label>
              Text <input name="text" defaultValue={selectedLayer.text} />
            </label>
          </form>
        )}
      </aside>
    </main>
    </>
  )
}
