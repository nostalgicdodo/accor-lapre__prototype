import type { Design } from "@accor-lapre/core"

export interface DesignSummary {
  readonly id: string
  readonly name: string
  readonly thumbnail: string | null
  readonly updatedAt: string
}

export interface StoredDesign extends DesignSummary {
  readonly design: Design
}

const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const headers: HeadersInit = init.body === undefined ? {} : { "content-type": "application/json" }
  const response = await fetch(`/api/designs${path}`, { ...init, headers })
  if (response.status === 404) throw new Response("Design not found", { status: 404 })
  if (!response.ok) throw new Error(`Design request failed: ${response.status} ${await response.text()}`)
  return (response.status === 204 ? undefined : await response.json()) as T
}

const json = (body: unknown) => JSON.stringify(body)

export const designsApi = {
  list: () => request<ReadonlyArray<DesignSummary>>(""),
  get: (id: string) => request<StoredDesign>(`/${id}`),
  create: (name: string, design: Design) =>
    request<StoredDesign>("", { method: "POST", body: json({ name, design }) }),
  save: (id: string, design: Design, thumbnail: string | null, keepalive = false) =>
    request<StoredDesign>(`/${id}`, { method: "PUT", body: json({ design, thumbnail }), keepalive }),
  rename: (id: string, name: string) => request<StoredDesign>(`/${id}`, { method: "PATCH", body: json({ name }) }),
  duplicate: (id: string) => request<StoredDesign>(`/${id}/duplicate`, { method: "POST" }),
  remove: (id: string) => request<void>(`/${id}`, { method: "DELETE" }),
}
