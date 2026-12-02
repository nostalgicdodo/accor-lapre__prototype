import { decodeDesign } from "@accor-lapre/core"
import { Hono } from "hono"
import type { DesignStore } from "./design-store.ts"

const optionalString = (value: unknown) => (typeof value === "string" ? value : null)

export const createApp = (store: DesignStore) => {
  const app = new Hono().basePath("/api")

  app.onError((error, c) => c.json({ error: error.message }, 400))

  app.get("/designs", (c) => c.json(store.list()))

  app.post("/designs", async (c) => {
    const body = (await c.req.json()) as { name?: unknown; design?: unknown }
    const name = optionalString(body.name) ?? "Untitled design"
    const design = decodeDesign(body.design)
    return c.json(store.create(name, design), 201)
  })

  app.get("/designs/:id", (c) => {
    const found = store.get(c.req.param("id"))
    return found ? c.json(found) : c.notFound()
  })

  app.put("/designs/:id", async (c) => {
    const body = (await c.req.json()) as { design?: unknown; thumbnail?: unknown }
    const saved = store.save(c.req.param("id"), decodeDesign(body.design), optionalString(body.thumbnail))
    return saved ? c.json(saved) : c.notFound()
  })

  app.patch("/designs/:id", async (c) => {
    const name = optionalString(((await c.req.json()) as { name?: unknown }).name)
    if (name === null) return c.json({ error: "name must be a string" }, 400)
    const renamed = store.rename(c.req.param("id"), name)
    return renamed ? c.json(renamed) : c.notFound()
  })

  app.post("/designs/:id/duplicate", (c) => {
    const copy = store.duplicate(c.req.param("id"))
    return copy ? c.json(copy, 201) : c.notFound()
  })

  app.delete("/designs/:id", (c) => (store.remove(c.req.param("id")) ? c.body(null, 204) : c.notFound()))

  return app
}
