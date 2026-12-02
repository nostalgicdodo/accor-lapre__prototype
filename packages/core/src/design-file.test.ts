import { describe, expect, it } from "vitest"
import { applyCommand, emptyDesign, parseDesignFile, serializeDesignFile } from "./index.ts"

const designWithText = () =>
  applyCommand(emptyDesign(), "addTextLayer", { printArea: "front", layerId: "t1", text: "Hello" })

describe("Design file", () => {
  it("round-trips a Design and its name", () => {
    const design = designWithText()
    expect(parseDesignFile(serializeDesignFile({ name: "My shirt", design }))).toEqual({ name: "My shirt", design })
  })

  it("round-trips an empty Design with an empty name", () => {
    const file = { name: "", design: emptyDesign() }
    expect(parseDesignFile(serializeDesignFile(file))).toEqual(file)
  })

  it("rejects text that is not JSON", () => {
    expect(() => parseDesignFile("not json")).toThrow()
  })

  it("rejects JSON that is not a Design file", () => {
    expect(() => parseDesignFile(JSON.stringify({ name: "x", design: emptyDesign() }))).toThrow()
  })

  it("rejects a Design file whose Design is malformed", () => {
    const text = serializeDesignFile({ name: "x", design: designWithText() }).replace('"fontSize": 72', '"fontSize": "big"')
    expect(() => parseDesignFile(text)).toThrow()
  })
})
