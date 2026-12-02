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

export const LayerState = Schema.Struct({
  groupId: Schema.NullOr(Schema.String).pipe(Schema.withDecodingDefaultKey(Effect.succeed(null))),
  hidden: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
  locked: Schema.Boolean.pipe(Schema.withDecodingDefaultKey(Effect.succeed(false))),
})
export type LayerState = typeof LayerState.Type

export const defaultLayerState = { groupId: null, hidden: false, locked: false } as const satisfies LayerState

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
  opacity: Schema.Finite.pipe(Schema.withDecodingDefaultKey(Effect.succeed(1))),
  ...LayerTransform.fields,
  ...LayerState.fields,
})
export type TextLayer = typeof TextLayer.Type

export const ImageLayer = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("image"),
  src: Schema.String,
  width: Schema.Finite,
  height: Schema.Finite,
  opacity: Schema.Finite,
  ...LayerTransform.fields,
  ...LayerState.fields,
})
export type ImageLayer = typeof ImageLayer.Type

export const shapeKinds = ["rectangle", "circle", "star", "line"] as const
export const ShapeKind = Schema.Literals(shapeKinds)
export type ShapeKind = typeof ShapeKind.Type

export const ShapeLayer = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("shape"),
  shape: ShapeKind,
  width: Schema.Finite,
  height: Schema.Finite,
  fill: Schema.String,
  opacity: Schema.Finite,
  ...LayerTransform.fields,
  ...LayerState.fields,
})
export type ShapeLayer = typeof ShapeLayer.Type

export const VectorLayer = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal("vector"),
  name: Schema.String,
  body: Schema.String,
  viewBoxWidth: Schema.Finite,
  viewBoxHeight: Schema.Finite,
  width: Schema.Finite,
  height: Schema.Finite,
  fill: Schema.String,
  opacity: Schema.Finite,
  ...LayerTransform.fields,
  ...LayerState.fields,
})
export type VectorLayer = typeof VectorLayer.Type

export const Layer = Schema.Union([TextLayer, ImageLayer, ShapeLayer, VectorLayer])
export type Layer = typeof Layer.Type

const starPoints = (width: number, height: number) =>
  Array.from({ length: 10 }, (_, index) => {
    const radius = index % 2 === 0 ? 0.5 : 0.19
    const angle = (index * Math.PI) / 5 - Math.PI / 2
    return `${width * (0.5 + radius * Math.cos(angle))} ${height * (0.5 + radius * Math.sin(angle))}`
  })

export const shapePathData = (shape: ShapeKind, width: number, height: number): string => {
  switch (shape) {
    case "rectangle":
    case "line":
      return `M0 0H${width}V${height}H0Z`
    case "circle": {
      const rx = width / 2
      const ry = height / 2
      return `M0 ${ry}A${rx} ${ry} 0 1 0 ${width} ${ry}A${rx} ${ry} 0 1 0 0 ${ry}Z`
    }
    case "star":
      return `M${starPoints(width, height).join("L")}Z`
  }
}

export const vectorLayerSvg = (layer: VectorLayer): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${layer.width}" height="${layer.height}" viewBox="0 0 ${layer.viewBoxWidth} ${layer.viewBoxHeight}" color="${layer.fill}" preserveAspectRatio="none">${layer.body}</svg>`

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
