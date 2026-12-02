import { Schema } from "effect"

export const POINTS_PER_INCH = 72

export const printAreaIds = ["front", "back", "leftSleeve", "rightSleeve"] as const
export const PrintAreaId = Schema.Literals(printAreaIds)
export type PrintAreaId = typeof PrintAreaId.Type

export const garmentColourIds = ["white", "black", "heatherGrey", "navy", "red", "forestGreen"] as const
export const GarmentColourId = Schema.Literals(garmentColourIds)
export type GarmentColourId = typeof GarmentColourId.Type

export interface PrintAreaSpec {
  readonly label: string
  readonly widthInches: number
  readonly heightInches: number
}

export interface GarmentColourSpec {
  readonly name: string
  readonly hex: string
}

export interface Garment {
  readonly defaultColour: GarmentColourId
  readonly colours: Readonly<Record<GarmentColourId, GarmentColourSpec>>
  readonly printAreas: Readonly<Record<PrintAreaId, PrintAreaSpec>>
}

export const tShirt: Garment = {
  defaultColour: "white",
  colours: {
    white: { name: "White", hex: "#ffffff" },
    black: { name: "Black", hex: "#1a1a1a" },
    heatherGrey: { name: "Heather grey", hex: "#b4b4b4" },
    navy: { name: "Navy", hex: "#1f2a44" },
    red: { name: "Red", hex: "#b3202a" },
    forestGreen: { name: "Forest green", hex: "#2f4f3a" },
  },
  printAreas: {
    front: { label: "Front", widthInches: 12, heightInches: 16 },
    back: { label: "Back", widthInches: 12, heightInches: 16 },
    leftSleeve: { label: "Left sleeve", widthInches: 4, heightInches: 4 },
    rightSleeve: { label: "Right sleeve", widthInches: 4, heightInches: 4 },
  },
}

export const printAreaSizePoints = (id: PrintAreaId) => ({
  width: tShirt.printAreas[id].widthInches * POINTS_PER_INCH,
  height: tShirt.printAreas[id].heightInches * POINTS_PER_INCH,
})

export const garmentColourHex = (id: GarmentColourId) => tShirt.colours[id].hex

export const garmentColourFromHex = (hex: string): GarmentColourId =>
  garmentColourIds.find((id) => garmentColourHex(id) === hex.toLowerCase()) ?? tShirt.defaultColour
