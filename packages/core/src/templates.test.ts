import { describe, expect, it } from "vitest"
import { Schema } from "effect"
import { Design, decodeDesign, printAreaIds, templates } from "./index.ts"

const layersOf = (design: Design) => printAreaIds.flatMap((area) => design.printAreas[area])

describe("Templates", () => {
  it("offers about twelve Templates with unique ids", () => {
    expect(templates).toHaveLength(12)
    expect(new Set(templates.map(({ id }) => id)).size).toBe(templates.length)
  })

  it("authors every Template as a Design that survives a save round trip", () => {
    for (const { design } of templates) {
      const encoded = JSON.parse(JSON.stringify(Schema.encodeSync(Design)(design)))
      expect(decodeDesign(encoded)).toEqual(design)
    }
  })

  it("gives every Template at least one Layer and unique Layer ids per Print Area", () => {
    for (const { design } of templates) {
      expect(layersOf(design).length).toBeGreaterThan(0)
      for (const area of printAreaIds) {
        const ids = design.printAreas[area].map(({ id }) => id)
        expect(new Set(ids).size).toBe(ids.length)
      }
    }
  })

  it("covers text, images and shapes, and at least one Template uses front and back", () => {
    const kinds = new Set(templates.flatMap(({ design }) => layersOf(design).map(({ kind }) => kind)))
    expect([...kinds].sort()).toEqual(["image", "shape", "text", "vector"])
    expect(templates.some(({ design }) => design.printAreas.front.length > 0 && design.printAreas.back.length > 0)).toBe(true)
  })
})
