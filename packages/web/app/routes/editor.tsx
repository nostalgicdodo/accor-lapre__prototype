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
} from "@accor-lapre/core"
import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import { designsApi, type StoredDesign } from "../designs-api.ts"
import { createDesignCanvas, type CanvasLayerSnapshot, type DesignCanvas } from "../editor/design-canvas.ts"
import { downloadFile } from "../download.ts"
import type { Route } from "./+types/editor"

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
const AUTOSAVE_DELAY_MS = 400

type SaveState = "saved" | "unsaved" | "saving" | "failed"

const saveStateLabels: Record<SaveState, string> = {
  saved: "All changes saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  failed: "Saving failed, retrying on the next change",
}

export const clientLoader = ({ params }: Route.ClientLoaderArgs) => designsApi.get(params.designId)

export default function EditorRoute({ loaderData }: Route.ComponentProps) {
  return <Editor key={loaderData.id} stored={loaderData} />
}

const useAutosave = (designId: string, design: Design, thumbnail: () => string | null) => {
  const [saveState, setSaveState] = useState<SaveState>("saved")
  const savedDesign = useRef<Design | null>(design)
  const latest = useRef({ design, thumbnail })
  latest.current = { design, thumbnail }

  const flush = useCallback(
    (keepalive: boolean) => {
      const { design, thumbnail } = latest.current
      if (design === savedDesign.current) return
      savedDesign.current = design
      setSaveState("saving")
      designsApi.save(designId, design, thumbnail(), keepalive).then(
        () => setSaveState(latest.current.design === design ? "saved" : "unsaved"),
        () => {
          savedDesign.current = null
          setSaveState("failed")
        },
      )
    },
    [designId],
  )

  useEffect(() => {
    if (design === savedDesign.current) return
    setSaveState("unsaved")
    const timer = setTimeout(() => flush(false), AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [design, flush])

  useEffect(() => {
    const onPageHide = () => flush(true)
    window.addEventListener("pagehide", onPageHide)
    return () => {
      window.removeEventListener("pagehide", onPageHide)
      flush(true)
    }
  }, [flush])

  return saveState
}

function Editor({ stored }: { readonly stored: StoredDesign }) {
  const [history, setHistory] = useState(() => createHistory(stored.design))
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<DesignCanvas | null>(null)
  const historyRef = useRef(history)
  historyRef.current = history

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
  const saveState = useAutosave(stored.id, design, () => canvasRef.current?.thumbnail() ?? null)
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
    downloadFile(`${stored.name || "design"}.lapre.json`, serializeDesignFile({ name: stored.name, design }))

  return (
    <>
    <header style={{ display: "flex", gap: 16, alignItems: "baseline", marginBottom: 16 }}>
      <Link to="/">My designs</Link>
      <h1 style={{ fontSize: 20, margin: 0 }}>{stored.name}</h1>
      <span role="status">{saveStateLabels[saveState]}</span>
      <button type="button" onClick={exportDesign}>
        Export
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
