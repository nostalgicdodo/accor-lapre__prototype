import type { CommandInput } from "@accor-lapre/core"

export type Icon = Pick<CommandInput<"addVectorLayer">, "name" | "body" | "viewBoxWidth" | "viewBoxHeight">

interface IconSet {
  readonly prefix: string
  readonly width?: number
  readonly height?: number
  readonly icons: Readonly<Record<string, { readonly body: string; readonly width?: number; readonly height?: number }>>
}

let iconSet: Promise<IconSet> | undefined
const loadIconSet = () => (iconSet ??= import("@iconify-json/mdi/icons.json").then((module) => module.default as IconSet))

export const searchIcons = async (query: string, limit = 24): Promise<ReadonlyArray<Icon>> => {
  const words = query.toLowerCase().split(/[\s-]+/).filter(Boolean)
  if (words.length === 0) return []
  const set = await loadIconSet()
  const wanted = words.join("-")
  const rank = (name: string) => (name === wanted ? 0 : name.startsWith(wanted) ? 1 : 2)
  return Object.entries(set.icons)
    .filter(([name]) => words.every((word) => name.includes(word)))
    .sort(([a], [b]) => rank(a) - rank(b) || a.length - b.length || a.localeCompare(b))
    .slice(0, limit)
    .map(([name, icon]) => ({
      name: `${set.prefix}:${name}`,
      body: icon.body,
      viewBoxWidth: icon.width ?? set.width ?? 16,
      viewBoxHeight: icon.height ?? set.height ?? 16,
    }))
}

export const iconPreviewUrl = (icon: Icon) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${icon.viewBoxWidth} ${icon.viewBoxHeight}">${icon.body}</svg>`,
  )}`
