import { applyCommand, type CommandInput, type CommandName } from "./commands.ts"
import type { Design } from "./design.ts"

export interface History {
  readonly past: ReadonlyArray<Design>
  readonly present: Design
  readonly future: ReadonlyArray<Design>
}

export const createHistory = (design: Design): History => ({ past: [], present: design, future: [] })

export const execute = <N extends CommandName>(history: History, name: N, input: CommandInput<N>): History => {
  const next = applyCommand(history.present, name, input)
  if (next === history.present) return history
  return { past: [...history.past, history.present], present: next, future: [] }
}

export const canUndo = (history: History) => history.past.length > 0
export const canRedo = (history: History) => history.future.length > 0

export const undo = (history: History): History => {
  const previous = history.past.at(-1)
  if (previous === undefined) return history
  return { past: history.past.slice(0, -1), present: previous, future: [history.present, ...history.future] }
}

export const redo = (history: History): History => {
  const [next, ...future] = history.future
  if (next === undefined) return history
  return { past: [...history.past, history.present], present: next, future }
}
