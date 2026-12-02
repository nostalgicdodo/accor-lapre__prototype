import { emptyDesign, parseDesignFile, UNTITLED_DESIGN_NAME, type Design, type SavedDesignSummary } from "@accor-lapre/core"
import { useState, type ChangeEvent } from "react"
import { Link, useNavigate, useRevalidator } from "react-router"
import { designsApi } from "../designs-api.ts"
import { TemplateGallery } from "../template-gallery.tsx"
import type { Route } from "./+types/my-designs"

export const clientLoader = () => designsApi.list()

const THUMBNAIL_SIZE = { width: 120, height: 160 }

export default function MyDesigns({ loaderData: designs }: Route.ComponentProps) {
  const navigate = useNavigate()
  const { revalidate } = useRevalidator()
  const [error, setError] = useState<string | null>(null)

  const attempt = (failure: string, action: () => Promise<unknown>) => async () => {
    try {
      await action()
      setError(null)
    } catch {
      setError(failure)
    }
    await revalidate()
  }

  const createDesign = async (name: string, design: Design) => {
    try {
      const created = await designsApi.create(name, design)
      await navigate(`/designs/${created.id}`)
    } catch {
      setError("Could not create a Design. Try again.")
    }
  }

  const importDesign = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ""
    if (file === undefined) return
    await attempt(`Could not import ${file.name}. Is it an Accor Lapré Design file?`, async () => {
      const { name, design } = parseDesignFile(await file.text())
      await designsApi.create(name, design)
    })()
  }

  return (
    <main style={{ display: "grid", gap: 16 }}>
      <h1 style={{ margin: 0 }}>My designs</h1>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button type="button" onClick={() => createDesign(UNTITLED_DESIGN_NAME, emptyDesign())}>
          New design
        </button>
        <label>
          Import design <input type="file" accept=".json,application/json" onChange={importDesign} />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {designs.length === 0 ? (
        <p>No designs yet. Start one with New design.</p>
      ) : (
        <ul aria-label="Designs" style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 16 }}>
          {designs.map((summary) => (
            <DesignCard key={summary.id} summary={summary} attempt={attempt} />
          ))}
        </ul>
      )}
      <h2 style={{ margin: 0 }}>Start from a Template</h2>
      <TemplateGallery onUse={({ name, design }) => createDesign(name, design)} />
    </main>
  )
}

type Attempt = (failure: string, action: () => Promise<unknown>) => () => Promise<void>

function DesignCard({ summary, attempt }: { readonly summary: SavedDesignSummary; readonly attempt: Attempt }) {
  const [renaming, setRenaming] = useState(false)
  const { id, name, thumbnail, updatedAt } = summary

  return (
    <li aria-label={name} style={{ display: "flex", gap: 16, alignItems: "center" }}>
      <Link to={`/designs/${id}`} aria-label={`Open ${name}`}>
        {thumbnail ? (
          <img src={thumbnail} alt="" {...THUMBNAIL_SIZE} style={{ objectFit: "contain", border: "1px solid #ccc" }} />
        ) : (
          <div style={{ ...THUMBNAIL_SIZE, border: "1px dashed #ccc" }} />
        )}
      </Link>
      <div style={{ display: "grid", gap: 8 }}>
        {renaming ? (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const newName = new FormData(event.currentTarget).get("name")
              setRenaming(false)
              if (typeof newName === "string") void attempt(`Could not rename ${name}.`, () => designsApi.rename(id, newName))()
            }}
          >
            <label>
              Name <input name="name" defaultValue={name} autoFocus />
            </label>{" "}
            <button type="submit">Save name</button>
          </form>
        ) : (
          <Link to={`/designs/${id}`}>{name || "(unnamed)"}</Link>
        )}
        <small>Edited {new Date(updatedAt).toLocaleString()}</small>
        <div style={{ display: "flex", gap: 8 }}>
          {!renaming && (
            <button type="button" onClick={() => setRenaming(true)}>
              Rename
            </button>
          )}
          <button type="button" onClick={attempt(`Could not duplicate ${name}.`, () => designsApi.duplicate(id))}>
            Duplicate
          </button>
          <button type="button" onClick={attempt(`Could not delete ${name}.`, () => designsApi.remove(id))}>
            Delete
          </button>
        </div>
      </div>
    </li>
  )
}
