import type { Layer, LayerTransform } from "@accor-lapre/core"
import { Canvas, IText, Path, Rect, Shadow, cache, type FabricObject } from "fabric"
import { isFontReady } from "./fonts.ts"

export interface DesignCanvasEvents {
  readonly onSelect: (layerId: string | null) => void
  readonly onTransform: (layerId: string, transform: LayerTransform) => void
  readonly onTextEdited: (layerId: string, text: string) => void
}

export interface DesignCanvasScene {
  readonly widthPoints: number
  readonly heightPoints: number
  readonly zoom: number
  readonly marginPoints: number
  readonly background: string
  readonly layers: ReadonlyArray<Layer>
  readonly selectedLayerId: string | null
}

export interface CanvasLayerSnapshot extends LayerTransform {
  readonly id: string
  readonly text: string
}

export interface CanvasTextStyleSnapshot {
  readonly id: string
  readonly visible: boolean
  readonly fontFamily: string
  readonly fontSize: number
  readonly fill: string
  readonly charSpacing: number
  readonly textAlign: string
  readonly curved: boolean
  readonly stroke: string | null
  readonly strokeWidth: number
  readonly shadow: { readonly color: string; readonly blur: number; readonly offsetX: number; readonly offsetY: number } | null
}

export interface CanvasSceneSnapshot {
  readonly background: string
  readonly boundary: { readonly left: number; readonly top: number; readonly width: number; readonly height: number }
}

const arcPath = (length: number, arcDegrees: number) => {
  const half = (Math.abs(arcDegrees) * Math.PI) / 360
  const radius = length / (2 * half)
  const direction = Math.sign(arcDegrees)
  const endX = radius * Math.sin(half)
  const endY = direction * radius * (1 - Math.cos(half))
  const sweep = direction > 0 ? 1 : 0
  return new Path(
    `M ${-endX} ${endY} A ${radius} ${radius} 0 0 ${sweep} 0 0 A ${radius} ${radius} 0 0 ${sweep} ${endX} ${endY}`,
    { visible: false },
  )
}

export const createDesignCanvas = (element: HTMLCanvasElement, events: DesignCanvasEvents) => {
  const canvas = new Canvas(element, { preserveObjectStacking: true })
  const objectsById = new Map<string, IText>()
  const idsByObject = new WeakMap<FabricObject, string>()
  const boundary = new Rect({
    left: 0,
    top: 0,
    originX: "left",
    originY: "top",
    fill: "transparent",
    stroke: "#808080",
    strokeDashArray: [12, 8],
    strokeUniform: true,
    objectCaching: false,
    selectable: false,
    evented: false,
  })
  canvas.add(boundary)

  let rendering = false
  let lastScene: DesignCanvasScene | null = null
  let disposed = false
  const redraw = () => {
    if (lastScene && !disposed) render(lastScene)
  }
  const idOf = (object: FabricObject | undefined) => (object ? idsByObject.get(object) : undefined)

  const reportSelection = () => events.onSelect(idOf(canvas.getActiveObject()) ?? null)
  canvas.on("selection:created", reportSelection)
  canvas.on("selection:updated", reportSelection)
  canvas.on("selection:cleared", reportSelection)

  canvas.on("object:modified", ({ target, transform }) => {
    if (transform === undefined) return
    const id = idOf(target)
    if (id === undefined) return
    const { left, top, scaleX, scaleY, angle } = target
    events.onTransform(id, { left, top, scaleX, scaleY, angle })
  })

  const createObject = (layer: Layer) => {
    const object = new IText(layer.text, { originX: "center", originY: "center" })
    object.on("editing:exited", () => {
      const id = idsByObject.get(object)
      if (id !== undefined && !rendering) events.onTextEdited(id, object.text)
    })
    objectsById.set(layer.id, object)
    idsByObject.set(object, layer.id)
    canvas.add(object)
    return object
  }

  const render = (scene: DesignCanvasScene) => {
    lastScene = scene
    rendering = true
    try {
      draw(scene)
    } finally {
      rendering = false
    }
  }

  const draw = (scene: DesignCanvasScene) => {
    const offset = scene.marginPoints * scene.zoom
    canvas.setDimensions({
      width: scene.widthPoints * scene.zoom + 2 * offset,
      height: scene.heightPoints * scene.zoom + 2 * offset,
    })
    canvas.setViewportTransform([scene.zoom, 0, 0, scene.zoom, offset, offset])
    canvas.backgroundColor = scene.background
    boundary.set({ width: scene.widthPoints, height: scene.heightPoints, strokeWidth: 1 / scene.zoom })
    boundary.setCoords()

    const wanted = new Set(scene.layers.map((layer) => layer.id))
    for (const [id, object] of objectsById) {
      if (wanted.has(id)) continue
      if (canvas.getActiveObject() === object) canvas.discardActiveObject()
      canvas.remove(object)
      objectsById.delete(id)
    }

    scene.layers.forEach((layer, index) => {
      const object = objectsById.get(layer.id) ?? createObject(layer)
      if (object.isEditing && object.text !== layer.text) object.exitEditing()
      const fontReady = isFontReady(layer.fontFamily, () => {
        cache.clearFontCache(layer.fontFamily)
        redraw()
      })
      object.set({
        visible: fontReady,
        text: layer.text,
        fontFamily: layer.fontFamily,
        fontSize: layer.fontSize,
        fill: layer.fill,
        charSpacing: layer.letterSpacing,
        textAlign: layer.textAlign,
        stroke: layer.outlineWidth > 0 ? layer.outlineColour : null,
        strokeWidth: layer.outlineWidth * 2,
        strokeLineJoin: "round",
        paintFirst: "stroke",
        shadow: layer.shadow && new Shadow({ ...layer.shadow, color: layer.shadow.colour }),
        path: undefined,
      })
      object.initDimensions()
      if (layer.arc !== 0) object.set({ path: arcPath(object.width, layer.arc) })
      object.set({
        left: layer.left,
        top: layer.top,
        angle: layer.angle,
        scaleX: layer.scaleX,
        scaleY: layer.scaleY,
      })
      object.setCoords()
      canvas.moveObjectTo(object, index)
    })
    canvas.bringObjectToFront(boundary)

    const selected = scene.selectedLayerId === null ? undefined : objectsById.get(scene.selectedLayerId)
    if (selected === undefined) {
      if (canvas.getActiveObject()) canvas.discardActiveObject()
    } else if (canvas.getActiveObject() !== selected) {
      canvas.setActiveObject(selected)
    }
    canvas.requestRenderAll()
  }

  const snapshot = (): ReadonlyArray<CanvasLayerSnapshot> =>
    canvas.getObjects().flatMap((object) => {
      const id = idsByObject.get(object)
      if (id === undefined || !(object instanceof IText)) return []
      const { text, left, top, scaleX, scaleY, angle } = object
      return [{ id, text, left, top, scaleX, scaleY, angle }]
    })

  const textStyleSnapshot = (): ReadonlyArray<CanvasTextStyleSnapshot> =>
    canvas.getObjects().flatMap((object) => {
      const id = idsByObject.get(object)
      if (id === undefined || !(object instanceof IText)) return []
      const shadow = object.shadow
      return [
        {
          id,
          visible: object.visible,
          fontFamily: object.fontFamily,
          fontSize: object.fontSize,
          fill: String(object.fill),
          charSpacing: object.charSpacing,
          textAlign: object.textAlign,
          curved: object.path !== undefined,
          stroke: object.stroke === null ? null : String(object.stroke),
          strokeWidth: object.strokeWidth,
          shadow: shadow && { color: shadow.color, blur: shadow.blur, offsetX: shadow.offsetX, offsetY: shadow.offsetY },
        },
      ]
    })

  const sceneSnapshot = (): CanvasSceneSnapshot => ({
    background: String(canvas.backgroundColor),
    boundary: { left: boundary.left, top: boundary.top, width: boundary.width, height: boundary.height },
  })

  const commitEditing = () => {
    for (const object of objectsById.values()) if (object.isEditing) object.exitEditing()
  }

  const thumbnail = () => canvas.toDataURL({ format: "png", multiplier: 0.4 })

  const dispose = () => {
    disposed = true
    return canvas.dispose()
  }

  return { render, commitEditing, snapshot, textStyleSnapshot, sceneSnapshot, thumbnail, dispose }
}

export type DesignCanvas = ReturnType<typeof createDesignCanvas>
