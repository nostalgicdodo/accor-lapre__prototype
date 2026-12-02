import { Effect, Schema, SchemaTransformation } from "effect"
import type { FontFamily } from "./fonts.ts"
import { GarmentColourId, garmentColourFromHex, tShirt } from "./garment.ts"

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

export const TextAlign = Schema.Literals(["left", "center", "right"])
export type TextAlign = typeof TextAlign.Type

export const TextShadow = Schema.Struct({
  colour: Schema.String,
  blur: Schema.Finite,
  offsetX: Schema.Finite,
  offsetY: Schema.Finite,
})
export type TextShadow = typeof TextShadow.Type

export const TextStyle = Schema.Struct({
  fontFamily: Schema.String,
  fontSize: Schema.Finite,
  fill: Schema.String,
  letterSpacing: Schema.Finite,
  textAlign: TextAlign,
  arc: Schema.Finite,
  outlineColour: Schema.String,
  outlineWidth: Schema.Finite,
  shadow: Schema.NullOr(TextShadow),
})
export type TextStyle = typeof TextStyle.Type

export const defaultTextStyle = {
  fontFamily: "Roboto" satisfies FontFamily,
  fontSize: 72,
  fill: "#000000",
  letterSpacing: 0,
  textAlign: "center",
  arc: 0,
  outlineColour: "#ffffff",
  outlineWidth: 0,
  shadow: null,
} as const satisfies TextStyle

const { fields } = TextStyle

export const TextLayer = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("text"),
  text: Schema.String,
  fontFamily: Schema.String,
  fontSize: Schema.Finite,
  fill: Schema.String,
  letterSpacing: fields.letterSpacing.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultTextStyle.letterSpacing))),
  textAlign: fields.textAlign.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultTextStyle.textAlign))),
  arc: fields.arc.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultTextStyle.arc))),
  outlineColour: fields.outlineColour.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultTextStyle.outlineColour))),
  outlineWidth: fields.outlineWidth.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultTextStyle.outlineWidth))),
  shadow: fields.shadow.pipe(Schema.withDecodingDefaultKey(Effect.succeed(defaultTextStyle.shadow))),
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
