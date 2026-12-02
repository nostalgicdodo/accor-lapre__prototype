import { shapeKinds, type ShapeKind } from "@accor-lapre/core"
import { useState } from "react"
import { iconPreviewUrl, searchIcons, type Icon } from "./icons.ts"

export interface ImageUpload {
  readonly src: string
  readonly width: number
  readonly height: number
}

export const shapeLabels: Readonly<Record<ShapeKind, string>> = {
  rectangle: "Rectangle",
  circle: "Circle",
  star: "Star",
  line: "Line",
}

const readImage = (file: File) =>
  new Promise<ImageUpload>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const src = String(reader.result)
      const image = new Image()
      image.onerror = () => reject(new Error(`Could not read ${file.name}`))
      image.onload = () => resolve({ src, width: image.naturalWidth, height: image.naturalHeight })
      image.src = src
    }
    reader.readAsDataURL(file)
  })

export function AddLayerPanel({
  onAddImage,
  onAddShape,
  onAddIcon,
}: {
  readonly onAddImage: (image: ImageUpload) => void
  readonly onAddShape: (shape: ShapeKind) => void
  readonly onAddIcon: (icon: Icon) => void
}) {
  const [results, setResults] = useState<ReadonlyArray<Icon> | null>(null)
  return (
    <>
      <label>
        Add image{" "}
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={async (event) => {
            const input = event.currentTarget
            const file = input.files?.[0]
            if (file) onAddImage(await readImage(file))
            input.value = ""
          }}
        />
      </label>
      <div role="group" aria-label="Add shape" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
        {shapeKinds.map((shape) => (
          <button key={shape} type="button" onClick={() => onAddShape(shape)}>
            {shapeLabels[shape]}
          </button>
        ))}
      </div>
      <form
        role="search"
        onSubmit={async (event) => {
          event.preventDefault()
          const query = new FormData(event.currentTarget).get("query")
          setResults(await searchIcons(typeof query === "string" ? query : ""))
        }}
      >
        <label>
          Icons <input name="query" type="search" placeholder="heart, star, music…" />
        </label>{" "}
        <button type="submit">Search</button>
      </form>
      {results && (
        <ul aria-label="Icon results" style={{ display: "flex", flexWrap: "wrap", gap: 4, listStyle: "none", margin: 0, padding: 0, maxWidth: 280 }}>
          {results.length === 0 && <li>No icons found</li>}
          {results.map((icon) => (
            <li key={icon.name}>
              <button type="button" aria-label={icon.name} title={icon.name} onClick={() => onAddIcon(icon)}>
                <img src={iconPreviewUrl(icon)} alt="" width={24} height={24} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
