import {
  initPrintRenderer,
  printAreasWithArtwork,
  printAreaSizePoints,
  printFileSvg,
  renderPrintPng,
  sfntFromWoff,
  tShirt,
  type Design,
  type FontFamily,
  type PrintAreaId,
  type PrintFont,
} from "@accor-lapre/core"
import roboto from "@fontsource/roboto/files/roboto-latin-400-normal.woff?url"
import openSans from "@fontsource/open-sans/files/open-sans-latin-400-normal.woff?url"
import montserrat from "@fontsource/montserrat/files/montserrat-latin-400-normal.woff?url"
import lato from "@fontsource/lato/files/lato-latin-400-normal.woff?url"
import poppins from "@fontsource/poppins/files/poppins-latin-400-normal.woff?url"
import oswald from "@fontsource/oswald/files/oswald-latin-400-normal.woff?url"
import bebasNeue from "@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff?url"
import anton from "@fontsource/anton/files/anton-latin-400-normal.woff?url"
import playfairDisplay from "@fontsource/playfair-display/files/playfair-display-latin-400-normal.woff?url"
import merriweather from "@fontsource/merriweather/files/merriweather-latin-400-normal.woff?url"
import lobster from "@fontsource/lobster/files/lobster-latin-400-normal.woff?url"
import pacifico from "@fontsource/pacifico/files/pacifico-latin-400-normal.woff?url"
import dancingScript from "@fontsource/dancing-script/files/dancing-script-latin-400-normal.woff?url"
import permanentMarker from "@fontsource/permanent-marker/files/permanent-marker-latin-400-normal.woff?url"
import bangers from "@fontsource/bangers/files/bangers-latin-400-normal.woff?url"
import resvgWasm from "@resvg/resvg-wasm/index_bg.wasm?url"
import { createDesignCanvas } from "./editor/design-canvas.ts"

const woffUrls: Record<FontFamily, string> = {
  Roboto: roboto,
  "Open Sans": openSans,
  Montserrat: montserrat,
  Lato: lato,
  Poppins: poppins,
  Oswald: oswald,
  "Bebas Neue": bebasNeue,
  Anton: anton,
  "Playfair Display": playfairDisplay,
  Merriweather: merriweather,
  Lobster: lobster,
  Pacifico: pacifico,
  "Dancing Script": dancingScript,
  "Permanent Marker": permanentMarker,
  Bangers: bangers,
}

const fonts = new Map<string, Promise<PrintFont>>()

const printFont = (family: string) =>
  fonts.get(family) ??
  fonts
    .set(
      family,
      fetch(woffUrls[family as FontFamily])
        .then((response) => response.arrayBuffer())
        .then((woff) => sfntFromWoff(new Uint8Array(woff)))
        .then((data) => ({ family, data })),
    )
    .get(family)!

const ignore = () => {}

const artworkSvg = async (design: Design, area: PrintAreaId) => {
  const layers = design.printAreas[area]
  const families = [...new Set(layers.flatMap((layer) => (layer.kind === "text" && !layer.hidden ? [layer.fontFamily] : [])))]
  await Promise.all(families.map((family) => document.fonts.load(`16px "${family}"`)))
  const canvas = createDesignCanvas(document.createElement("canvas"), { onSelect: ignore, onTransform: ignore, onTextEdited: ignore })
  const size = printAreaSizePoints(area)
  const { widthInches, heightInches } = tShirt.printAreas[area]
  try {
    canvas.render({
      widthPoints: size.width,
      heightPoints: size.height,
      zoom: 1,
      marginPoints: 0,
      background: "",
      layers,
      selectedLayerIds: [],
    })
    return { svg: await canvas.toSvg(`${widthInches}in`, `${heightInches}in`), fonts: await Promise.all(families.map(printFont)) }
  } finally {
    void canvas.dispose()
  }
}

export interface PrintFile {
  readonly area: PrintAreaId
  readonly svg: Blob
  readonly png: Blob
}

export const createPrintFiles = async (design: Design): Promise<ReadonlyArray<PrintFile>> => {
  await initPrintRenderer(fetch(resvgWasm))
  const files: PrintFile[] = []
  for (const area of printAreasWithArtwork(design)) {
    const artwork = await artworkSvg(design, area)
    const svg = printFileSvg(artwork.svg, artwork.fonts)
    const png = renderPrintPng(svg, area, artwork.fonts)
    files.push({
      area,
      svg: new Blob([svg], { type: "image/svg+xml" }),
      png: new Blob([png as Uint8Array<ArrayBuffer>], { type: "image/png" }),
    })
  }
  return files
}
