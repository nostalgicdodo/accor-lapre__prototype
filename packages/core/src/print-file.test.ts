import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { decode } from "fast-png"
import { beforeAll, describe, expect, it } from "vitest"
import {
  emptyDesign,
  initPrintRenderer,
  printAreasWithArtwork,
  printFileSvg,
  renderPrintPng,
  sfntFromWoff,
  type Design,
  type PrintFont,
  type TextLayer,
} from "./index.ts"

const resolve = createRequire(import.meta.url).resolve
const robotoWoff = new Uint8Array(readFileSync(resolve("@fontsource/roboto/files/roboto-latin-400-normal.woff")))

let roboto: PrintFont

beforeAll(async () => {
  await initPrintRenderer(readFileSync(resolve("@resvg/resvg-wasm/index_bg.wasm")))
  roboto = { family: "Roboto", data: await sfntFromWoff(robotoWoff) }
})

const text = (overrides: Partial<TextLayer>): TextLayer => ({
  id: "t",
  kind: "text",
  text: "Hi",
  fontFamily: "Roboto",
  fontSize: 72,
  fill: "#000000",
  letterSpacing: 0,
  textAlign: "center",
  arc: 0,
  outlineColour: "#ffffff",
  outlineWidth: 0,
  shadow: null,
  opacity: 1,
  left: 0,
  top: 0,
  angle: 0,
  scaleX: 1,
  scaleY: 1,
  groupId: null,
  hidden: false,
  locked: false,
  ...overrides,
})

const svg = (width: string, height: string, viewBox: string, body: string) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="no" ?><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${body}</svg>`

const frontSvg = (body: string) => svg("12in", "16in", "0 0 864 1152", body)

const pixels = (png: Uint8Array) => decode(png)
const alphaAt = (image: ReturnType<typeof decode>, x: number, y: number) =>
  image.data[(y * image.width + x) * image.channels + image.channels - 1]
const opaquePixels = (image: ReturnType<typeof decode>) => {
  let count = 0
  for (let index = image.channels - 1; index < image.data.length; index += image.channels) if (image.data[index]! > 0) count++
  return count
}

describe("Print Areas with artwork", () => {
  it("gives no Print Area for an empty Design", () => {
    expect(printAreasWithArtwork(emptyDesign())).toEqual([])
  })

  it("leaves out Print Areas whose only Layer is hidden", () => {
    const design: Design = {
      ...emptyDesign(),
      printAreas: { front: [text({})], back: [text({ hidden: true })], leftSleeve: [], rightSleeve: [text({ id: "s" })] },
    }
    expect(printAreasWithArtwork(design)).toEqual(["front", "rightSleeve"])
  })
})

describe("Print File PNG", () => {
  it("renders the front Print Area at 300 DPI of 12 by 16 inches", () => {
    const image = pixels(renderPrintPng(frontSvg(""), "front", []))
    expect([image.width, image.height]).toEqual([3600, 4800])
  })

  it("renders a sleeve Print Area at 300 DPI of 4 by 4 inches", () => {
    const image = pixels(renderPrintPng(svg("4in", "4in", "0 0 288 288", ""), "leftSleeve", []))
    expect([image.width, image.height]).toEqual([1200, 1200])
  })

  it("keeps the background transparent around the artwork", () => {
    const image = pixels(renderPrintPng(frontSvg(`<rect x="432" y="576" width="72" height="72" fill="#ff0000"/>`), "front", []))
    expect(image.channels).toBe(4)
    expect(alphaAt(image, 0, 0)).toBe(0)
    expect(alphaAt(image, 3599, 4799)).toBe(0)
    expect(alphaAt(image, 1950, 2550)).toBe(255)
  })

  it("draws text only with the chosen font passed in", () => {
    const body = `<text x="432" y="576" font-family="Roboto" font-size="144">Hi</text>`
    expect(opaquePixels(pixels(renderPrintPng(frontSvg(body), "front", [roboto])))).toBeGreaterThan(0)
    expect(opaquePixels(pixels(renderPrintPng(frontSvg(body), "front", [])))).toBe(0)
  })
})

describe("Print File SVG", () => {
  it("embeds each font as an @font-face inside the SVG", () => {
    const result = printFileSvg(frontSvg(`<rect width="1" height="1"/>`), [roboto])
    expect(result).toMatch(/<svg[^>]*><style>@font-face\{font-family:"Roboto";src:url\(data:font\/ttf;base64,[A-Za-z0-9+/=]+\)\}<\/style><rect/)
  })

  it("leaves the SVG unchanged without fonts", () => {
    const source = frontSvg(`<rect width="1" height="1"/>`)
    expect(printFileSvg(source, [])).toBe(source)
  })
})

describe("WOFF fonts", () => {
  it("converts a WOFF font to a TrueType font with the same tables", () => {
    const view = new DataView(roboto.data.buffer, roboto.data.byteOffset)
    expect(view.getUint32(0)).toBe(0x00010000)
    expect(view.getUint16(4)).toBe(new DataView(robotoWoff.buffer).getUint16(12))
  })
})
