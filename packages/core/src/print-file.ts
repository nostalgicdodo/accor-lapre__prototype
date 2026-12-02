import { initWasm, Resvg, type InitInput } from "@resvg/resvg-wasm"
import type { Design } from "./design.ts"
import { printAreaIds, tShirt, type PrintAreaId } from "./garment.ts"

export const PRINT_DPI = 300

export interface PrintFont {
  readonly family: string
  readonly data: Uint8Array
}

export const printAreasWithArtwork = (design: Design): ReadonlyArray<PrintAreaId> =>
  printAreaIds.filter((id) => design.printAreas[id].some((layer) => !layer.hidden))

export const printFilePixelSize = (area: PrintAreaId) => ({
  width: tShirt.printAreas[area].widthInches * PRINT_DPI,
  height: tShirt.printAreas[area].heightInches * PRINT_DPI,
})

let renderer: Promise<void> | undefined

export const initPrintRenderer = (wasm: InitInput | Promise<InitInput>) => (renderer ??= initWasm(wasm))

export const renderPrintPng = (svg: string, area: PrintAreaId, fonts: ReadonlyArray<PrintFont>): Uint8Array => {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: printFilePixelSize(area).width },
    font: { fontBuffers: fonts.map((font) => font.data), loadSystemFonts: false },
  })
  const image = resvg.render()
  try {
    return image.asPng()
  } finally {
    image.free()
    resvg.free()
  }
}

const base64 = (bytes: Uint8Array) => {
  let binary = ""
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }
  return btoa(binary)
}

export const printFileSvg = (svg: string, fonts: ReadonlyArray<PrintFont>): string => {
  if (fonts.length === 0) return svg
  const faces = fonts
    .map((font) => `@font-face{font-family:"${font.family}";src:url(data:font/ttf;base64,${base64(font.data)})}`)
    .join("")
  return svg.replace(/<svg\b[^>]*>/, (root) => `${root}<style>${faces}</style>`)
}

const inflate = async (bytes: Uint8Array) =>
  new Uint8Array(await new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer())

const WOFF_HEADER_SIZE = 44
const WOFF_ENTRY_SIZE = 20
const SFNT_HEADER_SIZE = 12
const SFNT_ENTRY_SIZE = 16

const padded = (length: number) => (length + 3) & ~3

export const sfntFromWoff = async (woff: Uint8Array): Promise<Uint8Array> => {
  const source = new DataView(woff.buffer, woff.byteOffset, woff.byteLength)
  const numTables = source.getUint16(12)
  const tables = await Promise.all(
    Array.from({ length: numTables }, async (_, index) => {
      const entry = WOFF_HEADER_SIZE + index * WOFF_ENTRY_SIZE
      const offset = source.getUint32(entry + 4)
      const compressedLength = source.getUint32(entry + 8)
      const length = source.getUint32(entry + 12)
      const stored = woff.subarray(offset, offset + compressedLength)
      return {
        tag: source.getUint32(entry),
        checksum: source.getUint32(entry + 16),
        data: compressedLength < length ? await inflate(stored) : stored,
      }
    }),
  )
  const headerSize = SFNT_HEADER_SIZE + numTables * SFNT_ENTRY_SIZE
  const sfnt = new Uint8Array(tables.reduce((size, table) => size + padded(table.data.length), headerSize))
  const target = new DataView(sfnt.buffer)
  const entrySelector = Math.floor(Math.log2(numTables))
  const searchRange = 2 ** entrySelector * SFNT_ENTRY_SIZE
  target.setUint32(0, source.getUint32(4))
  target.setUint16(4, numTables)
  target.setUint16(6, searchRange)
  target.setUint16(8, entrySelector)
  target.setUint16(10, numTables * SFNT_ENTRY_SIZE - searchRange)
  let offset = headerSize
  tables.forEach((table, index) => {
    const entry = SFNT_HEADER_SIZE + index * SFNT_ENTRY_SIZE
    target.setUint32(entry, table.tag)
    target.setUint32(entry + 4, table.checksum)
    target.setUint32(entry + 8, offset)
    target.setUint32(entry + 12, table.data.length)
    sfnt.set(table.data, offset)
    offset += padded(table.data.length)
  })
  return sfnt
}
