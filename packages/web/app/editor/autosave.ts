import type { Design } from "@accor-lapre/core"
import { useCallback, useEffect, useRef, useState } from "react"
import { designsApi } from "../designs-api.ts"

const AUTOSAVE_DELAY_MS = 400

export type SaveState = "saved" | "unsaved" | "saving" | "failed"

interface AutosaveState {
  design: Design
  thumbnail: () => string | null
  saved: Design
  inFlight: Promise<void> | null
}

export const useAutosave = (designId: string, design: Design, thumbnail: () => string | null) => {
  const [saveState, setSaveState] = useState<SaveState>("saved")
  const state = useRef<AutosaveState>({ design, thumbnail, saved: design, inFlight: null })
  state.current.design = design
  state.current.thumbnail = thumbnail

  const settle = useCallback(async () => {
    const current = state.current
    while (current.design !== current.saved) {
      if (current.inFlight) {
        await current.inFlight.catch(() => undefined)
        continue
      }
      const target = current.design
      setSaveState("saving")
      current.inFlight = designsApi.save(designId, target, current.thumbnail()).then(
        () => {
          current.saved = target
        },
      )
      try {
        await current.inFlight
      } catch {
        setSaveState("failed")
        return
      } finally {
        current.inFlight = null
      }
    }
    setSaveState("saved")
  }, [designId])

  useEffect(() => {
    if (design === state.current.saved) return
    setSaveState("unsaved")
    const timer = setTimeout(() => void settle(), AUTOSAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [design, settle])

  useEffect(() => {
    const current = state.current
    const onPageHide = () => {
      if (current.design !== current.saved) void designsApi.saveOnPageExit(designId, current.design)
    }
    window.addEventListener("pagehide", onPageHide)
    return () => {
      window.removeEventListener("pagehide", onPageHide)
      void settle()
    }
  }, [designId, settle])

  return { saveState, settle }
}
