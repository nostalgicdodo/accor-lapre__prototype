import { Schema, Struct } from "effect"
import { defaultLayerState, defaultTextStyle, LayerTransform, ShapeKind, TextStyle, type Design, type Layer, type ShapeLayer } from "./design.ts"
import { FontFamily } from "./fonts.ts"
import { GarmentColourId, PrintAreaId, printAreaSizePoints } from "./garment.ts"
import * as stack from "./layer-stack.ts"

interface CommandDefinition<S extends Schema.ConstraintDecoder<unknown>> {
  readonly description: string
  readonly input: S
  readonly apply: (design: Design, input: S["Type"]) => Design
}

const defineCommand = <S extends Schema.ConstraintDecoder<unknown>>(definition: CommandDefinition<S>) => {
  const decode = Schema.decodeUnknownSync(definition.input)
  return { ...definition, run: (design: Design, input: unknown) => definition.apply(design, decode(input)) }
}

const sameValue = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => sameValue(a[key as keyof typeof a], b[key as keyof typeof b]))
  )
}

const TextStyleChange = TextStyle.mapFields((fields) =>
  Struct.map({ ...fields, fontFamily: FontFamily }, Schema.optionalKey),
)

const updateLayer = (
  design: Design,
  printArea: PrintAreaId,
  layerId: string,
  update: (layer: Layer) => Layer,
): Design => {
  const layers = design.printAreas[printArea]
  const index = layers.findIndex((layer) => layer.id === layerId)
  const current = layers[index]
  if (current === undefined) return design
  const updated = update(current)
  if (sameValue(current, updated)) return design
  return {
    ...design,
    printAreas: { ...design.printAreas, [printArea]: layers.with(index, updated) },
  }
}

const setLayers = (design: Design, printArea: PrintAreaId, change: (layers: stack.Layers) => stack.Layers): Design => {
  const layers = design.printAreas[printArea]
  const next = change(layers)
  if (next.length === layers.length && next.every((layer, index) => sameValue(layer, layers[index]))) return design
  return { ...design, printAreas: { ...design.printAreas, [printArea]: next } }
}

const centredTransform = (printArea: PrintAreaId, scale: number) => {
  const size = printAreaSizePoints(printArea)
  return { left: size.width / 2, top: size.height / 2, angle: 0, scaleX: scale, scaleY: scale }
}

const addLayer = (design: Design, printArea: PrintAreaId, layer: Layer): Design => {
  if (design.printAreas[printArea].some(({ id }) => id === layer.id)) return design
  return {
    ...design,
    printAreas: { ...design.printAreas, [printArea]: [...design.printAreas[printArea], layer] },
  }
}

const defaultShapeSizes: Readonly<Record<ShapeKind, { readonly width: number; readonly height: number }>> = {
  rectangle: { width: 288, height: 216 },
  circle: { width: 288, height: 288 },
  star: { width: 288, height: 288 },
  line: { width: 360, height: 12 },
}

const defaultShapeFill: ShapeLayer["fill"] = "#2b6cb0"
const vectorSize = 192

const AddInput = { printArea: PrintAreaId, layerId: Schema.String }
const LayerRef = Schema.Struct(AddInput)
const ManyLayers = { printArea: PrintAreaId, layerIds: Schema.Array(Schema.String) }

export const commands = {
  setGarmentColour: defineCommand({
    description: "Change the Garment Colour of the Design.",
    input: Schema.Struct({ garmentColour: GarmentColourId }),
    apply: (design, { garmentColour }) =>
      design.garmentColour === garmentColour ? design : { ...design, garmentColour },
  }),
  addTextLayer: defineCommand({
    description: "Add a text Layer to a Print Area, centred, on top of the existing Layers. Does nothing if the layerId is already used in that Print Area.",
    input: Schema.Struct({ ...AddInput, text: Schema.String }),
    apply: (design, { printArea, layerId, text }) =>
      addLayer(design, printArea, {
        id: layerId,
        kind: "text",
        text,
        ...defaultTextStyle,
        opacity: 1,
        ...centredTransform(printArea, 1),
        ...defaultLayerState,
      }),
  }),
  addImageLayer: defineCommand({
    description:
      "Add a PNG or JPG image Layer to a Print Area, centred, on top of the existing Layers. src is a data URL; width and height are the image's size in pixels, drawn at one point per pixel and scaled down to fit half the Print Area. Does nothing if the layerId is already used in that Print Area.",
    input: Schema.Struct({ ...AddInput, src: Schema.String, width: Schema.Finite, height: Schema.Finite }),
    apply: (design, { printArea, layerId, src, width, height }) => {
      const size = printAreaSizePoints(printArea)
      const scale = Math.min(1, size.width / 2 / width, size.height / 2 / height)
      return addLayer(design, printArea, {
        id: layerId,
        kind: "image",
        src,
        width,
        height,
        opacity: 1,
        ...centredTransform(printArea, scale),
        ...defaultLayerState,
      })
    },
  }),
  addShapeLayer: defineCommand({
    description:
      "Add a basic shape Layer (rectangle, circle, star or line) to a Print Area, centred, on top of the existing Layers. Does nothing if the layerId is already used in that Print Area.",
    input: Schema.Struct({ ...AddInput, shape: ShapeKind }),
    apply: (design, { printArea, layerId, shape }) =>
      addLayer(design, printArea, {
        id: layerId,
        kind: "shape",
        shape,
        ...defaultShapeSizes[shape],
        fill: defaultShapeFill,
        opacity: 1,
        ...centredTransform(printArea, 1),
        ...defaultLayerState,
      }),
  }),
  addVectorLayer: defineCommand({
    description:
      "Add an icon or clipart as a vector Layer to a Print Area, centred, on top of the existing Layers. body is the inner SVG markup, which paints with currentColor so the Layer's fill recolours it; viewBoxWidth and viewBoxHeight are its SVG viewBox size. Does nothing if the layerId is already used in that Print Area.",
    input: Schema.Struct({
      ...AddInput,
      name: Schema.String,
      body: Schema.String,
      viewBoxWidth: Schema.Finite,
      viewBoxHeight: Schema.Finite,
    }),
    apply: (design, { printArea, layerId, name, body, viewBoxWidth, viewBoxHeight }) => {
      const unit = vectorSize / Math.max(viewBoxWidth, viewBoxHeight)
      return addLayer(design, printArea, {
        id: layerId,
        kind: "vector",
        name,
        body,
        viewBoxWidth,
        viewBoxHeight,
        width: viewBoxWidth * unit,
        height: viewBoxHeight * unit,
        fill: defaultTextStyle.fill,
        opacity: 1,
        ...centredTransform(printArea, 1),
        ...defaultLayerState,
      })
    },
  }),
  setLayerFill: defineCommand({
    description: "Change the colour of a text, shape or vector Layer to a CSS hex string. Image Layers keep their colours.",
    input: Schema.Struct({ ...LayerRef.fields, fill: Schema.String }),
    apply: (design, { printArea, layerId, fill }) =>
      updateLayer(design, printArea, layerId, (layer) => (layer.kind === "image" ? layer : { ...layer, fill })),
  }),
  setLayerOpacity: defineCommand({
    description: "Change the opacity of a Layer, from 0 (invisible) to 1 (fully opaque).",
    input: Schema.Struct({ ...LayerRef.fields, opacity: Schema.Finite }),
    apply: (design, { printArea, layerId, opacity }) =>
      updateLayer(design, printArea, layerId, (layer) => ({ ...layer, opacity })),
  }),
  setLayerText: defineCommand({
    description: "Replace the text of a text Layer.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, text: Schema.String }),
    apply: (design, { printArea, layerId, text }) =>
      updateLayer(design, printArea, layerId, (layer) => (layer.kind === "text" ? { ...layer, text } : layer)),
  }),
  styleTextLayer: defineCommand({
    description:
      "Change the style of a text Layer; omitted properties stay as they are. fontSize and outlineWidth are in points; letterSpacing is in thousandths of an em; arc is the angle in degrees the text bends through, positive curving upwards, negative downwards and 0 straight; shadow null removes the shadow. Colours are CSS hex strings.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, ...TextStyleChange.fields }),
    apply: (design, { printArea, layerId, ...style }) =>
      updateLayer(design, printArea, layerId, (layer) => (layer.kind === "text" ? { ...layer, ...style } : layer)),
  }),
  transformLayer: defineCommand({
    description:
      "Move, scale and rotate a Layer. left and top are the Layer's centre in points from the Print Area's top-left corner; angle is in degrees clockwise.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, ...LayerTransform.fields }),
    apply: (design, { printArea, layerId, ...transform }) =>
      updateLayer(design, printArea, layerId, (layer) => ({ ...layer, ...transform })),
  }),
  transformLayers: defineCommand({
    description:
      "Move, scale and rotate several Layers in one step, as when dragging a multi-selection or a group. Each transform is as in transformLayer.",
    input: Schema.Struct({
      printArea: PrintAreaId,
      transforms: Schema.Array(Schema.Struct({ layerId: Schema.String, ...LayerTransform.fields })),
    }),
    apply: (design, { printArea, transforms }) =>
      setLayers(design, printArea, (layers) =>
        layers.map((layer) => {
          const change = transforms.find(({ layerId }) => layerId === layer.id)
          if (change === undefined) return layer
          const { layerId: _, ...transform } = change
          return { ...layer, ...transform }
        }),
      ),
  }),
  groupLayers: defineCommand({
    description:
      "Group at least two Layers so they select, move and restack together. Any given Layer's whole group joins the new group. The grouped Layers gather, in their stacking order, just below the topmost of them; nothing moves on the canvas.",
    input: Schema.Struct({ ...ManyLayers, groupId: Schema.String }),
    apply: (design, { printArea, layerIds, groupId }) =>
      setLayers(design, printArea, (layers) => stack.groupLayers(layers, layerIds, groupId)),
  }),
  ungroupLayers: defineCommand({
    description: "Ungroup the whole group of each given Layer; nothing moves on the canvas.",
    input: Schema.Struct(ManyLayers),
    apply: (design, { printArea, layerIds }) =>
      setLayers(design, printArea, (layers) => stack.ungroupLayers(layers, layerIds)),
  }),
  restackLayers: defineCommand({
    description:
      "Move Layers up or down the stack, keeping their order: forward or backward steps past the next Layer or group, front and back go to the top or bottom. Any given Layer's whole group moves with it.",
    input: Schema.Struct({ ...ManyLayers, to: Schema.Literals(["forward", "backward", "front", "back"]) }),
    apply: (design, { printArea, layerIds, to }) =>
      setLayers(design, printArea, (layers) => stack.restackLayers(layers, layerIds, to)),
  }),
  setLayersHidden: defineCommand({
    description: "Hide or show Layers. Hidden Layers are not drawn.",
    input: Schema.Struct({ ...ManyLayers, hidden: Schema.Boolean }),
    apply: (design, { printArea, layerIds, hidden }) =>
      setLayers(design, printArea, (layers) => stack.updateLayers(layers, layerIds, (layer) => ({ ...layer, hidden }))),
  }),
  setLayersLocked: defineCommand({
    description: "Lock or unlock Layers. Locked Layers can't be selected or moved on the canvas.",
    input: Schema.Struct({ ...ManyLayers, locked: Schema.Boolean }),
    apply: (design, { printArea, layerIds, locked }) =>
      setLayers(design, printArea, (layers) => stack.updateLayers(layers, layerIds, (layer) => ({ ...layer, locked }))),
  }),
  duplicateLayers: defineCommand({
    description:
      "Copy Layers, keeping their order, just above the topmost of them, nudged a quarter inch down and right. newLayerIds gives the unused id of each copy, matching layerIds by position. Copies of a group form a new group.",
    input: Schema.Struct({ ...ManyLayers, newLayerIds: Schema.Array(Schema.String) }),
    apply: (design, { printArea, layerIds, newLayerIds }) =>
      setLayers(design, printArea, (layers) => stack.duplicateLayers(layers, layerIds, newLayerIds)),
  }),
  deleteLayers: defineCommand({
    description: "Delete Layers.",
    input: Schema.Struct(ManyLayers),
    apply: (design, { printArea, layerIds }) =>
      setLayers(design, printArea, (layers) => stack.deleteLayers(layers, layerIds)),
  }),
}

export type Commands = typeof commands
export type CommandName = keyof Commands
export type CommandInput<N extends CommandName> = Commands[N]["input"]["Type"]

export const applyCommand = <N extends CommandName>(design: Design, name: N, input: CommandInput<N>): Design =>
  commands[name].run(design, input)
