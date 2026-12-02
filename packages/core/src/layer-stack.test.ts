import { describe, expect, it } from "vitest"
import { createHistory, decodeDesign, emptyDesign, execute, undo, type History } from "./index.ts"

const printArea = "front"
const ids = (history: History) => history.present.printAreas.front.map(({ id }) => id)
const layer = (history: History, id: string) => {
  const found = history.present.printAreas.front.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(`no Layer ${id}`)
  return found
}
const transformOf = (history: History, id: string) => {
  const { left, top, angle, scaleX, scaleY } = layer(history, id)
  return { left, top, angle, scaleX, scaleY }
}

const withLayers = (...layerIds: ReadonlyArray<string>) =>
  layerIds.reduce(
    (history, layerId, index) =>
      execute(
        execute(history, "addShapeLayer", { printArea, layerId, shape: "rectangle" }),
        "transformLayer",
        { printArea, layerId, left: index * 10, top: index * 20, angle: 0, scaleX: 1, scaleY: 1 },
      ),
    createHistory(emptyDesign()),
  )

const grouped = (history: History, layerIds: ReadonlyArray<string>, groupId = "g1") =>
  execute(history, "groupLayers", { printArea, layerIds, groupId })

describe("new Layers", () => {
  it("start visible, unlocked and ungrouped", () => {
    expect(layer(withLayers("a"), "a")).toMatchObject({ hidden: false, locked: false, groupId: null })
  })

  it("decode from Designs saved before Layers could be hidden, locked or grouped", () => {
    const { hidden, locked, groupId, ...saved } = layer(withLayers("a"), "a")
    const design = decodeDesign({ ...emptyDesign(), printAreas: { ...emptyDesign().printAreas, front: [saved] } })
    expect(design.printAreas.front[0]).toMatchObject({ hidden: false, locked: false, groupId: null })
  })
})

describe("transform many Layers", () => {
  it("moves every given Layer in one undoable step", () => {
    const before = withLayers("a", "b", "c")
    const moved = { left: 5, top: 6, angle: 90, scaleX: 2, scaleY: 2 }
    const after = execute(before, "transformLayers", {
      printArea,
      transforms: [
        { layerId: "a", ...moved },
        { layerId: "c", ...moved, left: 0 },
      ],
    })
    expect(transformOf(after, "a")).toEqual(moved)
    expect(transformOf(after, "b")).toEqual(transformOf(before, "b"))
    expect(transformOf(after, "c")).toEqual({ ...moved, left: 0 })
    expect(undo(after).present).toBe(before.present)
  })

  it("adds no undo step when nothing moves", () => {
    const before = withLayers("a")
    expect(execute(before, "transformLayers", { printArea, transforms: [{ layerId: "a", ...transformOf(before, "a") }] })).toBe(before)
    expect(execute(before, "transformLayers", { printArea, transforms: [] })).toBe(before)
  })
})

describe("group and ungroup", () => {
  it("groups Layers without moving them on the canvas", () => {
    const before = withLayers("a", "b")
    const after = grouped(before, ["a", "b"])
    expect([layer(after, "a").groupId, layer(after, "b").groupId]).toEqual(["g1", "g1"])
    expect(transformOf(after, "a")).toEqual(transformOf(before, "a"))
    expect(transformOf(after, "b")).toEqual(transformOf(before, "b"))
  })

  it("gathers the grouped Layers just below the topmost one, keeping their order", () => {
    expect(ids(grouped(withLayers("a", "b", "c", "d"), ["d", "a", "c"]))).toEqual(["b", "a", "c", "d"])
  })

  it("needs at least two Layers", () => {
    const before = withLayers("a", "b")
    expect(grouped(before, ["a"])).toBe(before)
    expect(grouped(before, [])).toBe(before)
    expect(grouped(before, ["a", "missing"])).toBe(before)
  })

  it("brings the whole group of any given member into a new group", () => {
    const after = grouped(grouped(withLayers("a", "b", "c"), ["a", "b"]), ["b", "c"], "g2")
    expect(["a", "b", "c"].map((id) => layer(after, id).groupId)).toEqual(["g2", "g2", "g2"])
  })

  it("ungroups the whole group of any given member without moving it", () => {
    const before = grouped(withLayers("a", "b", "c"), ["a", "b"])
    const after = execute(before, "ungroupLayers", { printArea, layerIds: ["a"] })
    expect(["a", "b", "c"].map((id) => layer(after, id).groupId)).toEqual([null, null, null])
    expect(transformOf(after, "b")).toEqual(transformOf(before, "b"))
    expect(ids(after)).toEqual(ids(before))
    expect(undo(after).present).toBe(before.present)
  })

  it("does nothing when ungrouping Layers that are not grouped", () => {
    const before = withLayers("a", "b")
    expect(execute(before, "ungroupLayers", { printArea, layerIds: ["a", "b"] })).toBe(before)
  })
})

describe("restack", () => {
  const restack = (history: History, layerIds: ReadonlyArray<string>, to: "forward" | "backward" | "front" | "back") =>
    execute(history, "restackLayers", { printArea, layerIds, to })

  it("moves one Layer forward, backward, to the front and to the back", () => {
    const before = withLayers("a", "b", "c", "d")
    expect(ids(restack(before, ["b"], "forward"))).toEqual(["a", "c", "b", "d"])
    expect(ids(restack(before, ["c"], "backward"))).toEqual(["a", "c", "b", "d"])
    expect(ids(restack(before, ["a"], "front"))).toEqual(["b", "c", "d", "a"])
    expect(ids(restack(before, ["d"], "back"))).toEqual(["d", "a", "b", "c"])
  })

  it("does nothing past the top or the bottom", () => {
    const before = withLayers("a", "b")
    expect(restack(before, ["b"], "forward")).toBe(before)
    expect(restack(before, ["b"], "front")).toBe(before)
    expect(restack(before, ["a"], "backward")).toBe(before)
    expect(restack(before, ["a"], "back")).toBe(before)
  })

  it("moves several Layers together, keeping their order", () => {
    expect(ids(restack(withLayers("a", "b", "c", "d"), ["a", "c"], "front"))).toEqual(["b", "d", "a", "c"])
  })

  it("moves a group as one unit, and steps over another group as one unit", () => {
    const before = grouped(grouped(withLayers("a", "b", "c", "d", "e"), ["a", "b"]), ["c", "d"], "g2")
    expect(ids(restack(before, ["a"], "forward"))).toEqual(["c", "d", "a", "b", "e"])
    expect(ids(restack(before, ["e"], "backward"))).toEqual(["a", "b", "e", "c", "d"])
    expect(undo(restack(before, ["a"], "forward")).present).toBe(before.present)
  })
})

describe("hide and lock", () => {
  it("hides and shows one or many Layers", () => {
    const hidden = execute(withLayers("a", "b", "c"), "setLayersHidden", { printArea, layerIds: ["a", "c"], hidden: true })
    expect(["a", "b", "c"].map((id) => layer(hidden, id).hidden)).toEqual([true, false, true])
    const shown = execute(hidden, "setLayersHidden", { printArea, layerIds: ["a"], hidden: false })
    expect(layer(shown, "a").hidden).toBe(false)
    expect(undo(shown).present).toBe(hidden.present)
  })

  it("locks and unlocks one or many Layers", () => {
    const locked = execute(withLayers("a", "b"), "setLayersLocked", { printArea, layerIds: ["a", "b"], locked: true })
    expect([layer(locked, "a").locked, layer(locked, "b").locked]).toEqual([true, true])
    expect(layer(execute(locked, "setLayersLocked", { printArea, layerIds: ["b"], locked: false }), "b").locked).toBe(false)
  })

  it("adds no undo step when nothing changes", () => {
    const before = withLayers("a")
    expect(execute(before, "setLayersHidden", { printArea, layerIds: ["a"], hidden: false })).toBe(before)
    expect(execute(before, "setLayersLocked", { printArea, layerIds: ["missing"], locked: true })).toBe(before)
  })
})

describe("duplicate", () => {
  it("copies one Layer just above it, nudged down and right", () => {
    const before = withLayers("a", "b")
    const after = execute(before, "duplicateLayers", { printArea, layerIds: ["a"], newLayerIds: ["a2"] })
    expect(ids(after)).toEqual(["a", "a2", "b"])
    const { id, left, top, ...rest } = layer(after, "a2")
    const { id: _, left: originalLeft, top: originalTop, ...original } = layer(before, "a")
    expect(rest).toEqual(original)
    expect({ left, top }).toEqual({ left: originalLeft + 18, top: originalTop + 18 })
    expect(undo(after).present).toBe(before.present)
  })

  it("copies many Layers above the topmost one, keeping their order", () => {
    const after = execute(withLayers("a", "b", "c"), "duplicateLayers", {
      printArea,
      layerIds: ["c", "a"],
      newLayerIds: ["c2", "a2"],
    })
    expect(ids(after)).toEqual(["a", "b", "c", "a2", "c2"])
  })

  it("gives a copied group its own group", () => {
    const after = execute(grouped(withLayers("a", "b"), ["a", "b"]), "duplicateLayers", {
      printArea,
      layerIds: ["a", "b"],
      newLayerIds: ["a2", "b2"],
    })
    const copyGroup = layer(after, "a2").groupId
    expect(copyGroup).not.toBe("g1")
    expect(copyGroup).not.toBeNull()
    expect(layer(after, "b2").groupId).toBe(copyGroup)
  })

  it("does nothing without a fresh id for every copy", () => {
    const before = withLayers("a", "b")
    expect(execute(before, "duplicateLayers", { printArea, layerIds: ["a"], newLayerIds: [] })).toBe(before)
    expect(execute(before, "duplicateLayers", { printArea, layerIds: ["a"], newLayerIds: ["b"] })).toBe(before)
    expect(execute(before, "duplicateLayers", { printArea, layerIds: [], newLayerIds: [] })).toBe(before)
  })
})

describe("delete", () => {
  it("deletes one or many Layers", () => {
    const before = withLayers("a", "b", "c")
    expect(ids(execute(before, "deleteLayers", { printArea, layerIds: ["b"] }))).toEqual(["a", "c"])
    const after = execute(before, "deleteLayers", { printArea, layerIds: ["a", "c"] })
    expect(ids(after)).toEqual(["b"])
    expect(undo(after).present).toBe(before.present)
  })

  it("does nothing for unknown Layers", () => {
    const before = withLayers("a")
    expect(execute(before, "deleteLayers", { printArea, layerIds: ["missing"] })).toBe(before)
  })
})
