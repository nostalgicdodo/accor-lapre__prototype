import { shapePathData, snapBox, vectorLayerSvg, type Box, type Layer, type LayerTransform, type Snap, type TextLayer } from "@accor-lapre/core"
import { ActiveSelection, Canvas, FabricImage, IText, Path, Rect, Shadow, cache, util, type FabricObject } from "fabric"
import { isFontReady } from "./fonts.ts"

export interface DesignCanvasEvents {
  readonly onSelect: (layerIds: ReadonlyArray<string>) => void
  readonly onTransform: (transforms: ReadonlyArray<LayerTransform & { readonly layerId: string }>) => void
  readonly onTextEdited: (layerId: string, text: string) => void
}

export interface DesignCanvasScene {
  readonly widthPoints: number
  readonly heightPoints: number
  readonly zoom: number
  readonly marginPoints: number
  readonly background: string
  readonly layers: ReadonlyArray<Layer>
  readonly selectedLayerIds: ReadonlyArray<string>
}

export interface CanvasLayerBox {
  readonly layerId: string
  readonly box: Box
}

const snapDistancePixels = 6
const guideColour = "#e0115f"
const noGuides: Snap["guides"] = { x: null, y: null }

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
  readonly curvedGlyphLefts: ReadonlyArray<number>
  readonly stroke: string | null
  readonly strokeWidth: number
  readonly shadow: { readonly color: string; readonly blur: number; readonly offsetX: number; readonly offsetY: number } | null
}

export interface CanvasObjectSnapshot extends LayerTransform {
  readonly id: string
  readonly kind: Layer["kind"]
  readonly opacity: number
  readonly fill: string | null
  readonly drawn: boolean
  readonly visible: boolean
  readonly selectable: boolean
}

export interface CanvasSceneSnapshot {
  readonly background: string
  readonly boundary: { readonly left: number; readonly top: number; readonly width: number; readonly height: number }
  readonly zoom: number
}

const arcPathData = (length: number, arcDegrees: number) => {
  const half = (Math.abs(arcDegrees) * Math.PI) / 360
  const radius = length / (2 * half)
  const direction = Math.sign(arcDegrees)
  const endX = radius * Math.sin(half)
  const endY = direction * radius * (1 - Math.cos(half))
  const sweep = direction > 0 ? 1 : 0
  return `M ${-endX} ${endY} A ${radius} ${radius} 0 0 ${sweep} 0 0 A ${radius} ${radius} 0 0 ${sweep} ${endX} ${endY}`
}

const measuredLength = (path: Path) => util.getPathSegmentsInfo(path.path).at(-1)?.length ?? 0

const arcPath = (length: number, arcDegrees: number) => {
  const path = new Path(arcPathData(length, arcDegrees), { visible: false })
  const measured = measuredLength(path)
  if (measured >= length || measured === 0) return path
  return new Path(arcPathData((length * length) / measured, arcDegrees), { visible: false })
}

type CanvasEntry =
  | { readonly kind: "text"; readonly object: IText }
  | { readonly kind: "image" | "vector"; readonly object: FabricImage; src: string }
  | { readonly kind: "shape"; readonly object: Path; readonly geometry: string }

const svgDataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const layerSource = (layer: Layer) =>
  layer.kind === "image" ? layer.src : layer.kind === "vector" ? svgDataUrl(vectorLayerSvg(layer)) : ""

const shapeGeometry = (layer: Layer) =>
  layer.kind === "shape" ? `${layer.shape}:${layer.width}x${layer.height}` : ""

const loadImage = (src: string, onLoad: (element: HTMLImageElement) => void) => {
  const element = new Image()
  element.onload = () => onLoad(element)
  element.src = src
  return element
}

const isDrawn = (object: FabricObject) => {
  if (!(object instanceof FabricImage)) return true
  const element = object.getElement()
  return element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0
}

export const createDesignCanvas = (element: HTMLCanvasElement, events: DesignCanvasEvents) => {
  const canvas = new Canvas(element, { preserveObjectStacking: true })
  const objectsById = new Map<string, CanvasEntry>()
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
    excludeFromExport: true,
  })
  canvas.add(boundary)

  let rendering = false
  let lastScene: DesignCanvasScene | null = null
  let disposed = false
  const redraw = () => {
    if (lastScene && !disposed) render(lastScene)
  }
  const idOf = (object: FabricObject | undefined) => (object ? idsByObject.get(object) : undefined)

  const reportSelection = () => {
    if (!rendering) events.onSelect(canvas.getActiveObjects().flatMap((object) => idOf(object) ?? []))
  }
  canvas.on("selection:created", reportSelection)
  canvas.on("selection:updated", reportSelection)
  canvas.on("selection:cleared", reportSelection)

  let guides = noGuides
  const boxOf = (object: FabricObject): Box => {
    const { left, top, width, height } = object.getBoundingRect()
    return { left, top, width, height }
  }

  canvas.on("object:moving", ({ target }) => {
    if (lastScene === null) return
    const moving = new Set(target instanceof ActiveSelection ? target.getObjects() : [target])
    const others = [...objectsById.values()].flatMap(({ object }) =>
      moving.has(object) || !object.visible ? [] : [boxOf(object)],
    )
    target.setCoords()
    const area = { left: 0, top: 0, width: lastScene.widthPoints, height: lastScene.heightPoints }
    const snap = snapBox(boxOf(target), others, area, snapDistancePixels / lastScene.zoom)
    target.set({ left: target.left + snap.dx, top: target.top + snap.dy })
    target.setCoords()
    guides = snap.guides
  })

  canvas.on("mouse:up", () => {
    if (guides === noGuides) return
    guides = noGuides
    canvas.requestRenderAll()
  })

  canvas.on("after:render", ({ ctx }) => {
    if (lastScene === null || (guides.x === null && guides.y === null)) return
    const { widthPoints, heightPoints } = lastScene
    const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = canvas.viewportTransform
    ctx.save()
    ctx.setTransform(a, b, c, d, e, f)
    ctx.strokeStyle = guideColour
    ctx.lineWidth = 1 / a
    ctx.beginPath()
    if (guides.x !== null) {
      ctx.moveTo(guides.x, 0)
      ctx.lineTo(guides.x, heightPoints)
    }
    if (guides.y !== null) {
      ctx.moveTo(0, guides.y)
      ctx.lineTo(widthPoints, guides.y)
    }
    ctx.stroke()
    ctx.restore()
  })

  canvas.on("object:modified", ({ target, transform }) => {
    if (transform === undefined) return
    const objects = target instanceof ActiveSelection ? target.getObjects() : [target]
    events.onTransform(
      objects.flatMap((object) => {
        const layerId = idOf(object)
        if (layerId === undefined) return []
        const { translateX, translateY, scaleX, scaleY, angle } = util.qrDecompose(object.calcTransformMatrix())
        return [{ layerId, left: translateX, top: translateY, scaleX, scaleY, angle }]
      }),
    )
  })

  const createEntry = (layer: Layer): CanvasEntry => {
    const origin = { originX: "center", originY: "center" } as const
    switch (layer.kind) {
      case "text": {
        const object = new IText(layer.text, origin)
        object.on("editing:exited", () => {
          const id = idsByObject.get(object)
          if (id !== undefined && !rendering) events.onTextEdited(id, object.text)
        })
        return { kind: "text", object }
      }
      case "image":
      case "vector": {
        const src = layerSource(layer)
        const object = new FabricImage(
          loadImage(src, () => {
            object.set({ dirty: true })
            canvas.requestRenderAll()
          }),
          { ...origin, width: layer.width, height: layer.height },
        )
        return { kind: layer.kind, object, src }
      }
      case "shape":
        return {
          kind: "shape",
          object: new Path(shapePathData(layer.shape, layer.width, layer.height), { ...origin, strokeWidth: 0 }),
          geometry: shapeGeometry(layer),
        }
    }
  }

  const removeEntry = (id: string, { object }: CanvasEntry) => {
    if (canvas.getActiveObject() === object) canvas.discardActiveObject()
    canvas.remove(object)
    objectsById.delete(id)
  }

  const entryFor = (layer: Layer) => {
    const existing = objectsById.get(layer.id)
    if (existing?.kind === layer.kind && (existing.kind !== "shape" || existing.geometry === shapeGeometry(layer))) {
      return existing
    }
    if (existing) removeEntry(layer.id, existing)
    const entry = createEntry(layer)
    objectsById.set(layer.id, entry)
    idsByObject.set(entry.object, layer.id)
    canvas.add(entry.object)
    return entry
  }

  const styleText = (object: IText, layer: TextLayer) => {
    if (layer.hidden && object.isEditing) object.exitEditing()
    if (object.isEditing && object.text !== layer.text) object.exitEditing()
    const fontReady = isFontReady(layer.fontFamily, () => {
      cache.clearFontCache(layer.fontFamily)
      redraw()
    })
    object.set({
      visible: fontReady && !layer.hidden,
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
    if (layer.arc !== 0) object.set({ path: arcPath(object.width + (layer.fontSize * layer.letterSpacing) / 1000, layer.arc) })
  }

  const styleEntry = (entry: CanvasEntry, layer: Layer) => {
    if (entry.kind === "text" && layer.kind === "text") styleText(entry.object, layer)
    if (entry.kind === "shape" && layer.kind === "shape") entry.object.set({ fill: layer.fill })
    if ((entry.kind === "image" || entry.kind === "vector") && (layer.kind === "image" || layer.kind === "vector")) {
      const src = layerSource(layer)
      if (entry.src === src) return
      entry.src = src
      const size = { width: layer.width, height: layer.height }
      loadImage(src, (element) => {
        if (entry.src !== src) return
        entry.object.setElement(element, size)
        canvas.requestRenderAll()
      })
    }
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
    if (canvas.getActiveObject() instanceof ActiveSelection) canvas.discardActiveObject()

    const wanted = new Set(scene.layers.map((layer) => layer.id))
    for (const [id, entry] of objectsById) if (!wanted.has(id)) removeEntry(id, entry)

    scene.layers.forEach((layer, index) => {
      const entry = entryFor(layer)
      styleEntry(entry, layer)
      const { object } = entry
      if (entry.kind !== "text") object.set({ visible: !layer.hidden })
      object.set({
        selectable: !layer.locked,
        evented: !layer.locked && !layer.hidden,
        hasControls: !layer.locked,
        lockMovementX: layer.locked,
        lockMovementY: layer.locked,
        lockRotation: layer.locked,
        lockScalingX: layer.locked,
        lockScalingY: layer.locked,
        opacity: layer.opacity,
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

    const selected = scene.selectedLayerIds.flatMap((id) => {
      const object = objectsById.get(id)?.object
      return object?.visible ? [object] : []
    })
    const movable = selected.filter((object) => object.selectable)
    const [only] = selected
    if (selected.length === 0) {
      if (canvas.getActiveObject()) canvas.discardActiveObject()
    } else if (selected.length === 1 && only !== undefined) {
      if (canvas.getActiveObject() !== only) canvas.setActiveObject(only)
    } else if (movable.length === 1 && movable[0] !== undefined) {
      canvas.setActiveObject(movable[0])
    } else if (movable.length > 1) {
      canvas.setActiveObject(new ActiveSelection(movable, { canvas }))
    } else if (canvas.getActiveObject()) {
      canvas.discardActiveObject()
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

  const objectSnapshot = (): ReadonlyArray<CanvasObjectSnapshot> =>
    canvas.getObjects().flatMap((object) => {
      const id = idsByObject.get(object)
      const entry = id === undefined ? undefined : objectsById.get(id)
      if (id === undefined || entry === undefined) return []
      const { scaleX, scaleY, angle, opacity } = object
      const fill = entry.kind === "vector" ? decodeURIComponent(entry.src).match(/color="([^"]*)"/)?.[1] : object.fill
      const { translateX, translateY } = util.qrDecompose(object.calcTransformMatrix())
      return [
        {
          id,
          kind: entry.kind,
          left: translateX,
          top: translateY,
          scaleX,
          scaleY,
          angle,
          opacity,
          fill: fill ? String(fill) : null,
          drawn: isDrawn(object),
          visible: object.visible,
          selectable: object.selectable,
        },
      ]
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
          curvedGlyphLefts: object.path === undefined ? [] : (object.__charBounds[0] ?? []).flatMap(({ renderLeft }) => renderLeft ?? []),
          stroke: object.stroke === null ? null : String(object.stroke),
          strokeWidth: object.strokeWidth,
          shadow: shadow && { color: shadow.color, blur: shadow.blur, offsetX: shadow.offsetX, offsetY: shadow.offsetY },
        },
      ]
    })

  const sceneSnapshot = (): CanvasSceneSnapshot => ({
    background: String(canvas.backgroundColor),
    boundary: { left: boundary.left, top: boundary.top, width: boundary.width, height: boundary.height },
    zoom: canvas.getZoom(),
  })

  const layerBoxes = (layerIds: ReadonlyArray<string>): ReadonlyArray<CanvasLayerBox> =>
    layerIds.flatMap((layerId) => {
      const object = objectsById.get(layerId)?.object
      if (object === undefined) return []
      object.setCoords()
      return [{ layerId, box: boxOf(object) }]
    })

  const currentGuides = () => guides

  const commitEditing = () => {
    for (const { object } of objectsById.values()) if (object instanceof IText && object.isEditing) object.exitEditing()
  }

  const thumbnail = () => canvas.toDataURL({ format: "png", multiplier: 0.4 })

  const imagesDecoded = () =>
    Promise.all(
      [...objectsById.values()].flatMap(({ object }) => {
        const element = object instanceof FabricImage ? object.getElement() : null
        return element instanceof HTMLImageElement ? [element.decode().catch(() => {})] : []
      }),
    )

  const toSvg = async (width: string, height: string) => {
    await imagesDecoded()
    if (lastScene === null) return ""
    return canvas
      .toSVG({ width, height, viewBox: { x: 0, y: 0, width: lastScene.widthPoints, height: lastScene.heightPoints } })
      .replaceAll(/(rotate="[^"]*")style=/g, "$1 style=")
  }

  const dispose = () => {
    disposed = true
    return canvas.dispose()
  }

  return { render, commitEditing, layerBoxes, guides: currentGuides, snapshot, objectSnapshot, textStyleSnapshot, sceneSnapshot, thumbnail, toSvg, dispose }
}

export type DesignCanvas = ReturnType<typeof createDesignCanvas>
