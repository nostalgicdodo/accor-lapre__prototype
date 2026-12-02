import { Schema } from "effect"

export const PrintAreaId = Schema.Literals(["front", "back", "leftSleeve", "rightSleeve"])
export type PrintAreaId = typeof PrintAreaId.Type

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
  garmentColour: Schema.String,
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
  garmentColour: "#ffffff",
  printAreas: { front: [], back: [], leftSleeve: [], rightSleeve: [] },
})
