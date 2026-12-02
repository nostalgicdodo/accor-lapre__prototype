import type { PrintAreaId } from "./design.ts"

export const POINTS_PER_INCH = 72

export interface PrintAreaSpec {
  readonly label: string
  readonly widthInches: number
  readonly heightInches: number
}

export const printAreas: Readonly<Record<PrintAreaId, PrintAreaSpec>> = {
  front: { label: "Front", widthInches: 12, heightInches: 16 },
  back: { label: "Back", widthInches: 12, heightInches: 16 },
  leftSleeve: { label: "Left sleeve", widthInches: 4, heightInches: 4 },
  rightSleeve: { label: "Right sleeve", widthInches: 4, heightInches: 4 },
}

export const printAreaSizePoints = (id: PrintAreaId) => ({
  width: printAreas[id].widthInches * POINTS_PER_INCH,
  height: printAreas[id].heightInches * POINTS_PER_INCH,
})
