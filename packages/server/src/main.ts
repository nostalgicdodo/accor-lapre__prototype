import { serve } from "@hono/node-server"
import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { createApp } from "./app.ts"
import { openDesignStore } from "./design-store.ts"

const databasePath = process.env["DATABASE_PATH"] ?? "data/accor-lapre.sqlite"
const port = Number(process.env["PORT"] ?? 8787)

if (databasePath !== ":memory:") mkdirSync(dirname(databasePath), { recursive: true })
const store = openDesignStore(databasePath)

serve({ fetch: createApp(store).fetch, port }, ({ port }) => {
  console.log(`Accor Lapré server on http://localhost:${port}`)
})
