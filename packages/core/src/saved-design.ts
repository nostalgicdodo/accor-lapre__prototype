import type { Design } from "./design.ts"

export const UNTITLED_DESIGN_NAME = "Untitled design"

export interface SavedDesignSummary {
  readonly id: string
  readonly name: string
  readonly thumbnail: string | null
  readonly updatedAt: string
}

export interface SavedDesign extends SavedDesignSummary {
  readonly design: Design
}
