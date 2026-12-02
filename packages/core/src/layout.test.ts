import { describe, expect, it } from "vitest"
import { alignLayers, distributeLayers, snapBox, type Box, type LayerBox } from "./layout.ts"

const area: Box = { left: 0, top: 0, width: 1000, height: 800 }

const item = (layerId: string, left: number, top: number, width: number, height: number, groupId: string | null = null): LayerBox => ({
  layerId,
  groupId,
  box: { left, top, width, height },
})

describe("alignLayers", () => {
  const a = item("a", 100, 50, 100, 40)
  const b = item("b", 300, 200, 200, 100)

  it("aligns a multi-selection to the edges of its bounding box", () => {
    expect(alignLayers([a, b], "left", area)).toEqual([{ layerId: "b", dx: -200, dy: 0 }])
    expect(alignLayers([a, b], "right", area)).toEqual([{ layerId: "a", dx: 300, dy: 0 }])
    expect(alignLayers([a, b], "top", area)).toEqual([{ layerId: "b", dx: 0, dy: -150 }])
    expect(alignLayers([a, b], "bottom", area)).toEqual([{ layerId: "a", dx: 0, dy: 210 }])
  })

  it("centres a multi-selection on the middle of its bounding box", () => {
    expect(alignLayers([a, b], "centre", area)).toEqual([
      { layerId: "a", dx: 150, dy: 0 },
      { layerId: "b", dx: -100, dy: 0 },
    ])
    expect(alignLayers([a, b], "middle", area)).toEqual([
      { layerId: "a", dx: 0, dy: 105 },
      { layerId: "b", dx: 0, dy: -75 },
    ])
  })

  it("aligns a single Layer to the Print Area", () => {
    expect(alignLayers([a], "left", area)).toEqual([{ layerId: "a", dx: -100, dy: 0 }])
    expect(alignLayers([a], "centre", area)).toEqual([{ layerId: "a", dx: 350, dy: 0 }])
    expect(alignLayers([a], "bottom", area)).toEqual([{ layerId: "a", dx: 0, dy: 710 }])
  })

  it("moves a group as one unit", () => {
    const g1 = item("g1", 100, 0, 50, 50, "g")
    const g2 = item("g2", 200, 0, 50, 50, "g")
    const c = item("c", 500, 0, 100, 50)
    expect(alignLayers([g1, g2, c], "right", area)).toEqual([
      { layerId: "g1", dx: 350, dy: 0 },
      { layerId: "g2", dx: 350, dy: 0 },
    ])
  })

  it("does nothing with no Layers or when already aligned", () => {
    expect(alignLayers([], "left", area)).toEqual([])
    expect(alignLayers([a, item("c", 100, 300, 10, 10)], "left", area)).toEqual([])
  })
})

describe("distributeLayers", () => {
  it("spaces three or more Layers with equal gaps, keeping the outermost in place", () => {
    const layers = [item("a", 0, 0, 100, 10), item("c", 600, 0, 100, 10), item("b", 150, 0, 200, 10)]
    expect(distributeLayers(layers, "horizontal")).toEqual([{ layerId: "b", dx: 100, dy: 0 }])
  })

  it("distributes vertically", () => {
    const layers = [item("a", 0, 0, 10, 100), item("b", 0, 120, 10, 100), item("c", 0, 500, 10, 100)]
    expect(distributeLayers(layers, "vertical")).toEqual([{ layerId: "b", dx: 0, dy: 130 }])
  })

  it("treats a group as one unit", () => {
    const layers = [
      item("a", 0, 0, 100, 10),
      item("g1", 120, 0, 50, 10, "g"),
      item("g2", 170, 0, 50, 10, "g"),
      item("c", 600, 0, 100, 10),
    ]
    expect(distributeLayers(layers, "horizontal")).toEqual([
      { layerId: "g1", dx: 180, dy: 0 },
      { layerId: "g2", dx: 180, dy: 0 },
    ])
  })

  it("does nothing with fewer than three units", () => {
    expect(distributeLayers([], "horizontal")).toEqual([])
    expect(distributeLayers([item("a", 0, 0, 10, 10)], "horizontal")).toEqual([])
    expect(distributeLayers([item("a", 0, 0, 10, 10), item("b", 300, 40, 10, 10)], "horizontal")).toEqual([])
    expect(distributeLayers([item("g1", 0, 0, 10, 10, "g"), item("g2", 300, 0, 10, 10, "g"), item("b", 500, 0, 10, 10)], "horizontal")).toEqual([])
  })
})

describe("snapBox", () => {
  const moving: Box = { left: 103, top: 100, width: 100, height: 10 }

  it("snaps to the nearest Print Area edge or centre within the threshold", () => {
    expect(snapBox({ ...moving, left: 4 }, [], area, 5)).toEqual({ dx: -4, dy: 0, guides: { x: 0, y: null } })
    expect(snapBox({ ...moving, left: 447 }, [], area, 5)).toEqual({ dx: 3, dy: 0, guides: { x: 500, y: null } })
    expect(snapBox({ ...moving, top: 397 }, [], area, 5)).toEqual({ dx: 0, dy: -2, guides: { x: null, y: 400 } })
  })

  it("snaps to other Layers' edges and centres", () => {
    const other: Box = { left: 300, top: 10, width: 50, height: 50 }
    expect(snapBox({ ...moving, left: 252, top: 100 }, [other], area, 5)).toEqual({
      dx: -2,
      dy: 0,
      guides: { x: 300, y: null },
    })
  })

  it("snaps exactly at the threshold and not beyond it", () => {
    expect(snapBox({ ...moving, left: 5, top: 100 }, [], area, 5).guides.x).toBe(0)
    expect(snapBox({ ...moving, left: 6, top: 100 }, [], area, 5)).toEqual({ dx: 0, dy: 0, guides: { x: null, y: null } })
  })

  it("keeps a box already on a line in place with its guide", () => {
    expect(snapBox({ ...moving, left: 0, top: 100 }, [], area, 5)).toEqual({ dx: 0, dy: 0, guides: { x: 0, y: null } })
  })
})
