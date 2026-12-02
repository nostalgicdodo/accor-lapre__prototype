import type { Design } from "@accor-lapre/core"
import { DatabaseSync } from "node:sqlite"

export interface DesignSummary {
  readonly id: string
  readonly name: string
  readonly thumbnail: string | null
  readonly updatedAt: string
}

export interface StoredDesign extends DesignSummary {
  readonly design: Design
}

interface DesignRow {
  readonly id: string
  readonly name: string
  readonly thumbnail: string | null
  readonly updated_at: string
  readonly document?: string
}

const toSummary = (row: DesignRow): DesignSummary => ({
  id: row.id,
  name: row.name,
  thumbnail: row.thumbnail,
  updatedAt: row.updated_at,
})

export const openDesignStore = (path: string) => {
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS designs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      document TEXT NOT NULL,
      thumbnail TEXT,
      updated_at TEXT NOT NULL,
      seq INTEGER NOT NULL
    );
  `)

  const listRows = db.prepare("SELECT id, name, thumbnail, updated_at FROM designs ORDER BY seq DESC")
  const getRow = db.prepare("SELECT id, name, thumbnail, updated_at, document FROM designs WHERE id = ?")
  const insertRow = db.prepare(
    "INSERT INTO designs (id, name, document, thumbnail, updated_at, seq) VALUES (?, ?, ?, ?, ?, (SELECT coalesce(max(seq), 0) + 1 FROM designs))",
  )
  const updateDocument = db.prepare(
    "UPDATE designs SET document = ?, thumbnail = coalesce(?, thumbnail), updated_at = ?, seq = (SELECT max(seq) + 1 FROM designs) WHERE id = ?",
  )
  const updateName = db.prepare(
    "UPDATE designs SET name = ?, updated_at = ?, seq = (SELECT max(seq) + 1 FROM designs) WHERE id = ?",
  )
  const deleteRow = db.prepare("DELETE FROM designs WHERE id = ?")

  const now = () => new Date().toISOString()

  const get = (id: string): StoredDesign | undefined => {
    const row = getRow.get(id) as DesignRow | undefined
    if (row?.document === undefined) return undefined
    return { ...toSummary(row), design: JSON.parse(row.document) as Design }
  }

  const create = (name: string, design: Design, thumbnail: string | null = null): StoredDesign => {
    const id = crypto.randomUUID()
    insertRow.run(id, name, JSON.stringify(design), thumbnail, now())
    return get(id)!
  }

  return {
    list: (): ReadonlyArray<DesignSummary> => (listRows.all() as unknown as ReadonlyArray<DesignRow>).map(toSummary),
    get,
    create,
    save: (id: string, design: Design, thumbnail: string | null) =>
      updateDocument.run(JSON.stringify(design), thumbnail, now(), id).changes > 0 ? get(id) : undefined,
    rename: (id: string, name: string) => (updateName.run(name, now(), id).changes > 0 ? get(id) : undefined),
    duplicate: (id: string) => {
      const source = get(id)
      return source && create(`Copy of ${source.name}`, source.design, source.thumbnail)
    },
    remove: (id: string) => deleteRow.run(id).changes > 0,
    close: () => db.close(),
  }
}

export type DesignStore = ReturnType<typeof openDesignStore>
