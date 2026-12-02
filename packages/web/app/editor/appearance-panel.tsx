import type { Layer } from "@accor-lapre/core"
import { ColourInput, CommitInput } from "./inputs.tsx"

export function AppearancePanel({
  layer,
  onFill,
  onOpacity,
}: {
  readonly layer: Layer
  readonly onFill: (fill: string) => void
  readonly onOpacity: (opacity: number) => void
}) {
  return (
    <fieldset style={{ display: "grid", gap: 8 }}>
      <legend>Appearance</legend>
      {(layer.kind === "shape" || layer.kind === "vector") && (
        <ColourInput label="Colour" value={layer.fill} onCommit={onFill} />
      )}
      <label>
        Opacity{" "}
        <CommitInput
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(layer.opacity * 100)}
          onCommit={(percent) => onOpacity(Number(percent) / 100)}
        />{" "}
        {Math.round(layer.opacity * 100)}%
      </label>
    </fieldset>
  )
}
