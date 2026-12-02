import type { Alignment, Axis } from "@accor-lapre/core"

const alignments: ReadonlyArray<readonly [Alignment, string]> = [
  ["left", "Align left"],
  ["centre", "Align centre"],
  ["right", "Align right"],
  ["top", "Align top"],
  ["middle", "Align middle"],
  ["bottom", "Align bottom"],
]

const axes: ReadonlyArray<readonly [Axis, string]> = [
  ["horizontal", "Distribute horizontally"],
  ["vertical", "Distribute vertically"],
]

export function ArrangePanel({
  selectedCount,
  onAlign,
  onDistribute,
}: {
  readonly selectedCount: number
  readonly onAlign: (alignment: Alignment) => void
  readonly onDistribute: (axis: Axis) => void
}) {
  return (
    <div role="group" aria-label="Arrange" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {alignments.map(([alignment, label]) => (
        <button key={alignment} type="button" disabled={selectedCount === 0} onClick={() => onAlign(alignment)}>
          {label}
        </button>
      ))}
      {axes.map(([axis, label]) => (
        <button key={axis} type="button" disabled={selectedCount < 2} onClick={() => onDistribute(axis)}>
          {label}
        </button>
      ))}
    </div>
  )
}
