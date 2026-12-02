import { describe, expect, it } from "vitest"
import {
  createHistory,
  decodeDesign,
  defaultLayerState,
  defaultTextStyle,
  emptyDesign,
  execute,
  fontFamilies,
  undo,
  type History,
} from "./index.ts"

const withOneTextLayer = () =>
  execute(createHistory(emptyDesign()), "addTextLayer", { printArea: "front", layerId: "t1", text: "Hello" })

const frontLayer = (history: History) => {
  const layer = history.present.printAreas.front[0]
  return layer?.kind === "text" ? layer : undefined
}

describe("text style", () => {
  it("gives a new text Layer the default style in a curated font", () => {
    expect(frontLayer(withOneTextLayer())).toMatchObject(defaultTextStyle)
    expect(fontFamilies).toContain(defaultTextStyle.fontFamily)
  })

  it("offers about 15 curated fonts", () => {
    expect(fontFamilies.length).toBe(15)
  })

  it.each([
    ["font", { fontFamily: "Pacifico" }],
    ["size", { fontSize: 36 }],
    ["colour", { fill: "#ff0000" }],
    ["letter spacing", { letterSpacing: 200 }],
    ["negative letter spacing", { letterSpacing: -50 }],
    ["alignment", { textAlign: "right" }],
    ["arc", { arc: 90 }],
    ["downward arc", { arc: -180 }],
    ["outline", { outlineColour: "#ffffff", outlineWidth: 4 }],
    ["shadow", { shadow: { colour: "#000000", blur: 8, offsetX: 4, offsetY: 4 } }],
  ] as const)("sets the %s as one undoable step", (_, style) => {
    const before = withOneTextLayer()
    const after = execute(before, "styleTextLayer", { printArea: "front", layerId: "t1", ...style })
    expect(frontLayer(after)).toMatchObject({ ...defaultTextStyle, ...style, text: "Hello" })
    expect(after.past).toHaveLength(before.past.length + 1)
    expect(frontLayer(undo(after))).toEqual(frontLayer(before))
  })

  it("sets several properties at once", () => {
    const after = execute(withOneTextLayer(), "styleTextLayer", {
      printArea: "front",
      layerId: "t1",
      fontSize: 24,
      textAlign: "left",
    })
    expect(frontLayer(after)).toMatchObject({ fontSize: 24, textAlign: "left", fill: defaultTextStyle.fill })
  })

  it("removes the shadow with null", () => {
    const shadowed = execute(withOneTextLayer(), "styleTextLayer", {
      printArea: "front",
      layerId: "t1",
      shadow: { colour: "#000000", blur: 0, offsetX: 1, offsetY: 1 },
    })
    const after = execute(shadowed, "styleTextLayer", { printArea: "front", layerId: "t1", shadow: null })
    expect(frontLayer(after)?.shadow).toBeNull()
  })

  it("adds no undo step when nothing changes", () => {
    const before = withOneTextLayer()
    expect(execute(before, "styleTextLayer", { printArea: "front", layerId: "t1", arc: 0 })).toBe(before)
    expect(execute(before, "styleTextLayer", { printArea: "front", layerId: "t1" })).toBe(before)
  })

  it("adds no undo step when the shadow is set to an equal value", () => {
    const shadow = { colour: "#000000", blur: 2, offsetX: 1, offsetY: 1 }
    const before = execute(withOneTextLayer(), "styleTextLayer", { printArea: "front", layerId: "t1", shadow })
    expect(execute(before, "styleTextLayer", { printArea: "front", layerId: "t1", shadow: { ...shadow } })).toBe(before)
  })

  it("leaves the history unchanged for an unknown Layer", () => {
    const before = withOneTextLayer()
    expect(execute(before, "styleTextLayer", { printArea: "front", layerId: "missing", fontSize: 10 })).toBe(before)
  })

  it("rejects a font outside the curated list", () => {
    expect(() =>
      execute(withOneTextLayer(), "styleTextLayer", { printArea: "front", layerId: "t1", fontFamily: "Comic Sans MS" as never }),
    ).toThrow()
  })

  it("reads a text Layer saved before styling existed with the default style", () => {
    const layer = { id: "t1", kind: "text", text: "Old", fontFamily: "sans-serif", fontSize: 72, fill: "#000000", left: 0, top: 0, angle: 0, scaleX: 1, scaleY: 1 }
    const design = decodeDesign({ ...emptyDesign(), printAreas: { ...emptyDesign().printAreas, front: [layer] } })
    expect(design.printAreas.front[0]).toEqual({ ...defaultTextStyle, opacity: 1, ...defaultLayerState, ...layer })
  })
})
