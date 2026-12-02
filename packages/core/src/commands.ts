import { Schema, Struct } from "effect"
import { defaultTextStyle, LayerTransform, TextStyle, type Design, type Layer } from "./design.ts"
import { FontFamily } from "./fonts.ts"
import { GarmentColourId, PrintAreaId, printAreaSizePoints } from "./garment.ts"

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

export const commands = {
  setGarmentColour: defineCommand({
    description: "Change the Garment Colour of the Design.",
    input: Schema.Struct({ garmentColour: GarmentColourId }),
    apply: (design, { garmentColour }) =>
      design.garmentColour === garmentColour ? design : { ...design, garmentColour },
  }),
  addTextLayer: defineCommand({
    description: "Add a text Layer to a Print Area, centred, on top of the existing Layers. Does nothing if the layerId is already used in that Print Area.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, text: Schema.String }),
    apply: (design, { printArea, layerId, text }) => {
      if (design.printAreas[printArea].some((layer) => layer.id === layerId)) return design
      const size = printAreaSizePoints(printArea)
      const layer: Layer = {
        id: layerId,
        kind: "text",
        text,
        ...defaultTextStyle,
        left: size.width / 2,
        top: size.height / 2,
        angle: 0,
        scaleX: 1,
        scaleY: 1,
      }
      return {
        ...design,
        printAreas: { ...design.printAreas, [printArea]: [...design.printAreas[printArea], layer] },
      }
    },
  }),
  setLayerText: defineCommand({
    description: "Replace the text of a text Layer.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, text: Schema.String }),
    apply: (design, { printArea, layerId, text }) =>
      updateLayer(design, printArea, layerId, (layer) => ({ ...layer, text })),
  }),
  styleTextLayer: defineCommand({
    description:
      "Change the style of a text Layer; omitted properties stay as they are. fontSize and outlineWidth are in points; letterSpacing is in thousandths of an em; arc is the angle in degrees the text bends through, positive curving upwards, negative downwards and 0 straight; shadow null removes the shadow. Colours are CSS hex strings.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, ...TextStyleChange.fields }),
    apply: (design, { printArea, layerId, ...style }) =>
      updateLayer(design, printArea, layerId, (layer) => ({ ...layer, ...style })),
  }),
  transformLayer: defineCommand({
    description:
      "Move, scale and rotate a Layer. left and top are the Layer's centre in points from the Print Area's top-left corner; angle is in degrees clockwise.",
    input: Schema.Struct({ printArea: PrintAreaId, layerId: Schema.String, ...LayerTransform.fields }),
    apply: (design, { printArea, layerId, ...transform }) =>
      updateLayer(design, printArea, layerId, (layer) => ({ ...layer, ...transform })),
  }),
}

export type Commands = typeof commands
export type CommandName = keyof Commands
export type CommandInput<N extends CommandName> = Commands[N]["input"]["Type"]

export const applyCommand = <N extends CommandName>(design: Design, name: N, input: CommandInput<N>): Design =>
  commands[name].run(design, input)
