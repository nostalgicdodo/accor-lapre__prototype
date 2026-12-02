export interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export interface LayerBox {
  readonly layerId: string
  readonly groupId: string | null
  readonly box: Box
}

export interface LayerOffset {
  readonly layerId: string
  readonly dx: number
  readonly dy: number
}

export type Alignment = "left" | "centre" | "right" | "top" | "middle" | "bottom"
export type Axis = "horizontal" | "vertical"

interface Unit {
  readonly layerIds: ReadonlyArray<string>
  readonly box: Box
}

const union = (boxes: ReadonlyArray<Box>): Box => {
  const left = Math.min(...boxes.map((box) => box.left))
  const top = Math.min(...boxes.map((box) => box.top))
  const right = Math.max(...boxes.map((box) => box.left + box.width))
  const bottom = Math.max(...boxes.map((box) => box.top + box.height))
  return { left, top, width: right - left, height: bottom - top }
}

const toUnits = (items: ReadonlyArray<LayerBox>): ReadonlyArray<Unit> => {
  const grouped = new Map<string | number, Array<LayerBox>>()
  items.forEach((item, index) => {
    const key = item.groupId ?? index
    grouped.set(key, [...(grouped.get(key) ?? []), item])
  })
  return [...grouped.values()].map((members) => ({
    layerIds: members.map(({ layerId }) => layerId),
    box: union(members.map(({ box }) => box)),
  }))
}

const offsets = (units: ReadonlyArray<Unit>, move: (unit: Unit) => { dx: number; dy: number }) =>
  units.flatMap((unit) => {
    const { dx, dy } = move(unit)
    return dx === 0 && dy === 0 ? [] : unit.layerIds.map((layerId) => ({ layerId, dx, dy }))
  })

const alignmentMove = (alignment: Alignment, box: Box, target: Box) => {
  switch (alignment) {
    case "left":
      return { dx: target.left - box.left, dy: 0 }
    case "centre":
      return { dx: target.left + target.width / 2 - (box.left + box.width / 2), dy: 0 }
    case "right":
      return { dx: target.left + target.width - (box.left + box.width), dy: 0 }
    case "top":
      return { dx: 0, dy: target.top - box.top }
    case "middle":
      return { dx: 0, dy: target.top + target.height / 2 - (box.top + box.height / 2) }
    case "bottom":
      return { dx: 0, dy: target.top + target.height - (box.top + box.height) }
  }
}

export const alignLayers = (
  items: ReadonlyArray<LayerBox>,
  alignment: Alignment,
  printArea: Box,
): ReadonlyArray<LayerOffset> => {
  const units = toUnits(items)
  if (units.length === 0) return []
  const target = units.length === 1 ? printArea : union(units.map(({ box }) => box))
  return offsets(units, ({ box }) => alignmentMove(alignment, box, target))
}

export const distributeLayers = (items: ReadonlyArray<LayerBox>, axis: Axis): ReadonlyArray<LayerOffset> => {
  const units = toUnits(items)
  if (units.length < 3) return []
  const start = (box: Box) => (axis === "horizontal" ? box.left : box.top)
  const size = (box: Box) => (axis === "horizontal" ? box.width : box.height)
  const sorted = units.toSorted((a, b) => start(a.box) - start(b.box))
  const span = union(sorted.map(({ box }) => box))
  const gap = (size(span) - sorted.reduce((total, { box }) => total + size(box), 0)) / (sorted.length - 1)
  const shifts = new Map<Unit, number>()
  let next = start(span)
  for (const unit of sorted) {
    if (unit !== sorted.at(-1)) shifts.set(unit, next - start(unit.box))
    next += size(unit.box) + gap
  }
  return offsets(units, (unit) => {
    const shift = shifts.get(unit) ?? 0
    return axis === "horizontal" ? { dx: shift, dy: 0 } : { dx: 0, dy: shift }
  })
}

export interface Snap {
  readonly dx: number
  readonly dy: number
  readonly guides: { readonly x: number | null; readonly y: number | null }
}

const lines = (start: number, size: number) => [start, start + size / 2, start + size]

const nearest = (moving: ReadonlyArray<number>, targets: ReadonlyArray<number>, threshold: number) => {
  let best: { readonly shift: number; readonly line: number } | null = null
  for (const line of targets) {
    for (const edge of moving) {
      const shift = line - edge
      if (Math.abs(shift) <= threshold && (best === null || Math.abs(shift) < Math.abs(best.shift))) best = { shift, line }
    }
  }
  return best
}

export const snapBox = (box: Box, others: ReadonlyArray<Box>, printArea: Box, threshold: number): Snap => {
  const targets = [printArea, ...others]
  const x = nearest(
    lines(box.left, box.width),
    targets.flatMap((target) => lines(target.left, target.width)),
    threshold,
  )
  const y = nearest(
    lines(box.top, box.height),
    targets.flatMap((target) => lines(target.top, target.height)),
    threshold,
  )
  return { dx: x?.shift ?? 0, dy: y?.shift ?? 0, guides: { x: x?.line ?? null, y: y?.line ?? null } }
}
