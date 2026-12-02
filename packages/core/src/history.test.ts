import { describe, expect, it } from "vitest"
import { canRedo, canUndo, createHistory, emptyDesign, execute, redo, undo, type History, type Layer } from "./index.ts"

const textOf = (layer: Layer | undefined) => (layer?.kind === "text" ? layer.text : undefined)

const withOneTextLayer = () =>
  execute(createHistory(emptyDesign()), "addTextLayer", { printArea: "front", layerId: "t1", text: "Hello" })

describe("add text Layer", () => {
  it("adds a text Layer to the front Print Area of an empty Design", () => {
    const history = execute(createHistory(emptyDesign()), "addTextLayer", {
      printArea: "front",
      layerId: "t1",
      text: "Hello",
    })
    const layers = history.present.printAreas.front
    expect(layers).toHaveLength(1)
    expect(layers[0]).toMatchObject({ id: "t1", kind: "text", text: "Hello" })
    expect(history.present.printAreas.back).toEqual([])
  })

  it("stacks a second text Layer on top of the first", () => {
    const history = execute(withOneTextLayer(), "addTextLayer", { printArea: "front", layerId: "t2", text: "World" })
    expect(history.present.printAreas.front.map((layer) => layer.id)).toEqual(["t1", "t2"])
  })

  it("does nothing when the Layer id is already used", () => {
    const before = withOneTextLayer()
    expect(execute(before, "addTextLayer", { printArea: "front", layerId: "t1", text: "Again" })).toBe(before)
  })
})

describe("edit a text Layer", () => {
  it("replaces the text of the Layer", () => {
    const history = execute(withOneTextLayer(), "setLayerText", { printArea: "front", layerId: "t1", text: "Bonjour" })
    expect(textOf(history.present.printAreas.front[0])).toBe("Bonjour")
  })

  it("accepts empty text", () => {
    const history = execute(withOneTextLayer(), "setLayerText", { printArea: "front", layerId: "t1", text: "" })
    expect(textOf(history.present.printAreas.front[0])).toBe("")
  })

  it("adds no undo step when the text is unchanged", () => {
    const before = withOneTextLayer()
    expect(execute(before, "setLayerText", { printArea: "front", layerId: "t1", text: "Hello" })).toBe(before)
  })

  it("leaves the Design and history unchanged for an unknown Layer", () => {
    const before = withOneTextLayer()
    const after = execute(before, "setLayerText", { printArea: "front", layerId: "missing", text: "x" })
    expect(after).toBe(before)
  })
})

describe("transform a Layer", () => {
  it("sets position, scale and rotation", () => {
    const transform = { left: 100, top: 200, scaleX: 2, scaleY: 0.5, angle: 45 }
    const history = execute(withOneTextLayer(), "transformLayer", { printArea: "front", layerId: "t1", ...transform })
    expect(history.present.printAreas.front[0]).toMatchObject({ text: "Hello", ...transform })
  })

  it("accepts a zero scale and angle", () => {
    const transform = { left: 0, top: 0, scaleX: 0, scaleY: 1, angle: 0 }
    const history = execute(withOneTextLayer(), "transformLayer", { printArea: "front", layerId: "t1", ...transform })
    expect(history.present.printAreas.front[0]).toMatchObject(transform)
  })

  it("adds no undo step when nothing changes or the Layer is unknown", () => {
    const before = withOneTextLayer()
    const { left, top, scaleX, scaleY, angle } = before.present.printAreas.front[0]!
    const unchanged = { left, top, scaleX, scaleY, angle }
    expect(execute(before, "transformLayer", { printArea: "front", layerId: "t1", ...unchanged })).toBe(before)
    expect(execute(before, "transformLayer", { printArea: "front", layerId: "missing", ...unchanged })).toBe(before)
  })
})

describe("undo and redo", () => {
  const steps: ReadonlyArray<(history: History) => History> = [
    (h) => execute(h, "addTextLayer", { printArea: "front", layerId: "t1", text: "Hello" }),
    (h) => execute(h, "setLayerText", { printArea: "front", layerId: "t1", text: "Bonjour" }),
    (h) => execute(h, "transformLayer", { printArea: "front", layerId: "t1", left: 10, top: 20, scaleX: 1.5, scaleY: 1.5, angle: 90 }),
  ]

  it("restores the exact previous Design for every command, then redoes it", () => {
    const designs = [emptyDesign()]
    let history = createHistory(designs[0]!)
    for (const step of steps) {
      history = step(history)
      designs.push(history.present)
    }
    for (let i = designs.length - 2; i >= 0; i--) {
      history = undo(history)
      expect(history.present).toEqual(designs[i])
    }
    for (let i = 1; i < designs.length; i++) {
      history = redo(history)
      expect(history.present).toEqual(designs[i])
    }
  })

  it("does nothing on an empty history", () => {
    const history = createHistory(emptyDesign())
    expect(canUndo(history)).toBe(false)
    expect(canRedo(history)).toBe(false)
    expect(undo(history)).toBe(history)
    expect(redo(history)).toBe(history)
  })

  it("undoes a single command back to an empty Design", () => {
    const history = undo(steps[0]!(createHistory(emptyDesign())))
    expect(history.present).toEqual(emptyDesign())
    expect(canUndo(history)).toBe(false)
    expect(canRedo(history)).toBe(true)
  })

  it("discards the redo stack when a new command runs after an undo", () => {
    const undone = undo(steps[1]!(steps[0]!(createHistory(emptyDesign()))))
    const history = execute(undone, "setLayerText", { printArea: "front", layerId: "t1", text: "Hi" })
    expect(canRedo(history)).toBe(false)
    expect(textOf(redo(history).present.printAreas.front[0])).toBe("Hi")
  })
})
