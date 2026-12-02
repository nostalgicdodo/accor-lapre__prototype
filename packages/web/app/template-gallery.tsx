import { printAreaSizePoints, templates, tShirt, type Template } from "@accor-lapre/core"
import { useEffect, useRef } from "react"
import { createDesignCanvas } from "./editor/design-canvas.ts"

const PREVIEW_ZOOM = 0.15
const PREVIEW_MARGIN_POINTS = 48

const ignore = () => {}

function TemplatePreview({ template }: { readonly template: Template }) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const element = document.createElement("canvas")
    container.replaceChildren(element)
    const preview = createDesignCanvas(element, { onSelect: ignore, onTransform: ignore, onTextEdited: ignore })
    const size = printAreaSizePoints("front")
    preview.render({
      widthPoints: size.width,
      heightPoints: size.height,
      zoom: PREVIEW_ZOOM,
      marginPoints: PREVIEW_MARGIN_POINTS,
      background: tShirt.colours[template.design.garmentColour].hex,
      layers: template.design.printAreas.front,
      selectedLayerIds: [],
    })
    return () => {
      void preview.dispose()
      container.replaceChildren()
    }
  }, [template])

  return <div ref={containerRef} aria-hidden style={{ pointerEvents: "none", border: "1px solid #ccc" }} />
}

export function TemplateGallery({ onUse }: { readonly onUse: (template: Template) => void }) {
  return (
    <ul aria-label="Templates" style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexWrap: "wrap", gap: 16 }}>
      {templates.map((template) => (
        <li key={template.id} aria-label={template.name} style={{ display: "grid", gap: 8, justifyItems: "center" }}>
          <TemplatePreview template={template} />
          <button type="button" aria-label={`Use ${template.name}`} onClick={() => onUse(template)}>
            {template.name}
          </button>
        </li>
      ))}
    </ul>
  )
}
