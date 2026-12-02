import { Design, UNTITLED_DESIGN_NAME } from "@accor-lapre/core"
import { Schema } from "effect"
import { Hono, type Context } from "hono"
import { HTTPException } from "hono/http-exception"
import type { DesignStore } from "./design-store.ts"

const CreateBody = Schema.Struct({ name: Schema.optional(Schema.String), design: Design })
const SaveBody = Schema.Struct({ design: Design, thumbnail: Schema.NullOr(Schema.String) })
const RenameBody = Schema.Struct({ name: Schema.String })

const readBody = async <S extends Schema.ConstraintDecoder<unknown>>(c: Context, schema: S): Promise<S["Type"]> => {
  try {
    return Schema.decodeUnknownSync(schema)(await c.req.json())
  } catch (error) {
    throw new HTTPException(400, { message: error instanceof Error ? error.message : "Invalid request body" })
  }
}

export const createApp = (store: DesignStore) => {
  const app = new Hono().basePath("/api")

  app.get("/designs", (c) => c.json(store.list()))

  app.post("/designs", async (c) => {
    const { name, design } = await readBody(c, CreateBody)
    return c.json(store.create(name ?? UNTITLED_DESIGN_NAME, design), 201)
  })

  app.get("/designs/:id", (c) => {
    const found = store.get(c.req.param("id"))
    return found ? c.json(found) : c.notFound()
  })

  app.put("/designs/:id", async (c) => {
    const { design, thumbnail } = await readBody(c, SaveBody)
    const saved = store.save(c.req.param("id"), design, thumbnail)
    return saved ? c.json(saved) : c.notFound()
  })

  app.patch("/designs/:id", async (c) => {
    const { name } = await readBody(c, RenameBody)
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
