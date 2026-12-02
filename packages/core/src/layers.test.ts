import { describe, expect, it } from "vitest"
import {
  createHistory,
  decodeDesign,
  emptyDesign,
  execute,
  printAreaSizePoints,
  shapeKinds,
  shapePathData,
  undo,
  vectorLayerSvg,
  type History,
  type Layer,
} from "./index.ts"

const start = () => createHistory(emptyDesign())
const front = (history: History) => history.present.printAreas.front
const onlyLayer = (history: History): Layer => {
  const [layer] = front(history)
  if (layer === undefined) throw new Error("no Layer")
  return layer
}
const centre = printAreaSizePoints("front")

const heart = { name: "mdi:heart", body: '<path fill="currentColor" d="M0 0h24v24H0z"/>', viewBoxWidth: 24, viewBoxHeight: 24 }

const withImage = (width: number, height: number) =>
  execute(start(), "addImageLayer", { printArea: "front", layerId: "i1", src: "data:image/png;base64,AA==", width, height })

describe("image Layers", () => {
  it("adds an image centred at its natural size when it fits", () => {
    expect(onlyLayer(withImage(100, 50))).toMatchObject({
      kind: "image",
      src: "data:image/png;base64,AA==",
      width: 100,
      height: 50,
      left: centre.width / 2,
      top: centre.height / 2,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
    })
  })

  it("scales a large image down to fit half the Print Area", () => {
    const layer = onlyLayer(withImage(centre.width * 2, 10))
    expect(layer.scaleX).toBeCloseTo(0.25)
    expect(layer.scaleY).toBeCloseTo(0.25)
  })

  it("is stored with the Design and survives decoding", () => {
    const design = withImage(100, 50).present
    expect(decodeDesign(JSON.parse(JSON.stringify(design)))).toEqual(design)
  })

  it("ignores a colour change", () => {
    const before = withImage(100, 50)
    expect(execute(before, "setLayerFill", { printArea: "front", layerId: "i1", fill: "#ff0000" })).toBe(before)
  })
})

describe("shape Layers", () => {
  it.each([...shapeKinds])("adds a %s and recolours it as one undoable step", (shape) => {
    const added = execute(start(), "addShapeLayer", { printArea: "front", layerId: "s1", shape })
    const layer = onlyLayer(added)
    expect(layer).toMatchObject({ kind: "shape", shape, opacity: 1, left: centre.width / 2, top: centre.height / 2 })
    expect(shapePathData(shape, 100, 100)).toMatch(/^M/)

    const recoloured = execute(added, "setLayerFill", { printArea: "front", layerId: "s1", fill: "#ff0000" })
    expect(onlyLayer(recoloured)).toMatchObject({ fill: "#ff0000" })
    expect(undo(recoloured).present).toBe(added.present)
  })

  it("does nothing when the colour is unchanged", () => {
    const added = execute(start(), "addShapeLayer", { printArea: "front", layerId: "s1", shape: "circle" })
    const { fill } = onlyLayer(added) as Extract<Layer, { kind: "shape" }>
    expect(execute(added, "setLayerFill", { printArea: "front", layerId: "s1", fill })).toBe(added)
  })

  it("does not add a second Layer with the same id", () => {
    const added = execute(start(), "addShapeLayer", { printArea: "front", layerId: "s1", shape: "star" })
    expect(execute(added, "addShapeLayer", { printArea: "front", layerId: "s1", shape: "line" })).toBe(added)
  })
})

describe("vector Layers", () => {
  it("adds an icon as a recolourable vector Layer", () => {
    const added = execute(start(), "addVectorLayer", { printArea: "front", layerId: "v1", ...heart })
    expect(onlyLayer(added)).toMatchObject({ kind: "vector", ...heart, opacity: 1 })
    const recoloured = execute(added, "setLayerFill", { printArea: "front", layerId: "v1", fill: "#00ff00" })
    const layer = onlyLayer(recoloured)
    if (layer.kind !== "vector") throw new Error("not a vector")
    expect(vectorLayerSvg(layer)).toContain('color="#00ff00"')
    expect(vectorLayerSvg(layer)).toContain(heart.body)
  })
})

describe("opacity", () => {
  const withShape = () => execute(start(), "addShapeLayer", { printArea: "front", layerId: "s1", shape: "rectangle" })

  it.each([0, 0.5])("sets opacity %s as one undoable step", (opacity) => {
    const before = withShape()
    const after = execute(before, "setLayerOpacity", { printArea: "front", layerId: "s1", opacity })
    expect(onlyLayer(after).opacity).toBe(opacity)
    expect(undo(after).present).toBe(before.present)
  })

  it("does nothing when setting opacity 1 on a fully opaque Layer", () => {
    const before = withShape()
    expect(execute(before, "setLayerOpacity", { printArea: "front", layerId: "s1", opacity: 1 })).toBe(before)
  })

  it("restores opacity 1 after 0", () => {
    const hidden = execute(withShape(), "setLayerOpacity", { printArea: "front", layerId: "s1", opacity: 0 })
    const shown = execute(hidden, "setLayerOpacity", { printArea: "front", layerId: "s1", opacity: 1 })
    expect(onlyLayer(shown).opacity).toBe(1)
  })

  it("applies to text Layers, and older text Layers decode fully opaque", () => {
    const text = execute(start(), "addTextLayer", { printArea: "front", layerId: "t1", text: "Hi" })
    expect(onlyLayer(text).opacity).toBe(1)
    const { opacity: _, ...older } = onlyLayer(text)
    const decoded = decodeDesign({ ...text.present, printAreas: { ...text.present.printAreas, front: [older] } })
    expect(decoded.printAreas.front[0]?.opacity).toBe(1)
  })
})
