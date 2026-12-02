import { Schema, SchemaTransformation } from "effect"
import { GarmentColourId, garmentColourIds, tShirt } from "./garment.ts"

const garmentColourFromHex = (hex: string): GarmentColourId =>
  garmentColourIds.find((id) => tShirt.colours[id].hex === hex.toLowerCase()) ?? tShirt.defaultColour

const GarmentColourFromHex = Schema.String.pipe(
  Schema.decodeTo(
    GarmentColourId,
    SchemaTransformation.transform<GarmentColourId, string>({ decode: garmentColourFromHex, encode: (id) => id }),
  ),
)

export const LayerTransform = Schema.Struct({
  left: Schema.Finite,
  top: Schema.Finite,
  angle: Schema.Finite,
  scaleX: Schema.Finite,
  scaleY: Schema.Finite,
})
export type LayerTransform = typeof LayerTransform.Type

export const TextLayer = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("text"),
  text: Schema.String,
  fontFamily: Schema.String,
  fontSize: Schema.Finite,
  fill: Schema.String,
  ...LayerTransform.fields,
})
export type TextLayer = typeof TextLayer.Type

export const Layer = TextLayer
export type Layer = typeof Layer.Type

export const Design = Schema.Struct({
  garmentColour: Schema.Union([GarmentColourId, GarmentColourFromHex]),
  printAreas: Schema.Struct({
    front: Schema.Array(Layer),
    back: Schema.Array(Layer),
    leftSleeve: Schema.Array(Layer),
    rightSleeve: Schema.Array(Layer),
  }),
})
export type Design = typeof Design.Type

export const decodeDesign = Schema.decodeUnknownSync(Design)

export const emptyDesign = (): Design => ({
  garmentColour: tShirt.defaultColour,
  printAreas: { front: [], back: [], leftSleeve: [], rightSleeve: [] },
})
