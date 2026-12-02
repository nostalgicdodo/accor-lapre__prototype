import { describe, expect, it } from "vitest"
import { createHistory, decodeDesign, emptyDesign, execute, printAreaIds, printAreaSizePoints, undo } from "./index.ts"

describe("set Garment Colour", () => {
  it("starts a new Design on a white Garment", () => {
    expect(emptyDesign().garmentColour).toBe("white")
  })

  it("changes the Garment Colour and undoes back to the previous one", () => {
    const history = execute(createHistory(emptyDesign()), "setGarmentColour", { garmentColour: "black" })
    expect(history.present.garmentColour).toBe("black")
    expect(undo(history).present.garmentColour).toBe("white")
  })

  it("adds no undo step when the colour is unchanged", () => {
    const before = createHistory(emptyDesign())
    expect(execute(before, "setGarmentColour", { garmentColour: "white" })).toBe(before)
  })
})

describe("Print Areas", () => {
  it("gives every Print Area of the T-shirt its physical size in points", () => {
    expect(printAreaIds.map(printAreaSizePoints)).toEqual([
      { width: 864, height: 1152 },
      { width: 864, height: 1152 },
      { width: 288, height: 288 },
      { width: 288, height: 288 },
    ])
  })

  it("keeps each Print Area's Layers separate", () => {
    let history = execute(createHistory(emptyDesign()), "addTextLayer", { printArea: "front", layerId: "f", text: "Front" })
    history = execute(history, "addTextLayer", { printArea: "leftSleeve", layerId: "s", text: "Sleeve" })
    history = execute(history, "setLayerText", { printArea: "leftSleeve", layerId: "s", text: "Left" })
    const { front, back, leftSleeve, rightSleeve } = history.present.printAreas
    expect(front.map((layer) => layer.kind === "text" && layer.text)).toEqual(["Front"])
    expect(leftSleeve.map((layer) => layer.kind === "text" && layer.text)).toEqual(["Left"])
    expect(back).toEqual([])
    expect(rightSleeve).toEqual([])
  })

  it("centres a new Layer in its own Print Area", () => {
    const history = execute(createHistory(emptyDesign()), "addTextLayer", { printArea: "rightSleeve", layerId: "s", text: "x" })
    expect(history.present.printAreas.rightSleeve[0]).toMatchObject({ left: 144, top: 144 })
  })

  it("ignores a Layer edit aimed at the wrong Print Area", () => {
    const before = execute(createHistory(emptyDesign()), "addTextLayer", { printArea: "front", layerId: "f", text: "Front" })
    expect(execute(before, "setLayerText", { printArea: "back", layerId: "f", text: "Back" })).toBe(before)
  })
})

describe("Designs saved before Garment Colours were named", () => {
  const legacy = (garmentColour: string) => ({ ...emptyDesign(), garmentColour })

  it("opens a Design whose Garment Colour is a known hex code as that colour", () => {
    expect(decodeDesign(legacy("#1a1a1a")).garmentColour).toBe("black")
  })

  it("matches an uppercase hex code to its colour", () => {
    expect(decodeDesign(legacy("#1A1A1A")).garmentColour).toBe("black")
  })

  it("opens a Design whose Garment Colour is unknown on the default colour", () => {
    expect(decodeDesign(legacy("#123456")).garmentColour).toBe("white")
  })

  it("keeps a named Garment Colour", () => {
    expect(decodeDesign(legacy("navy")).garmentColour).toBe("navy")
  })
})
