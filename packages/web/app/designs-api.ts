import type { Design, SavedDesign, SavedDesignSummary } from "@accor-lapre/core"

const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const headers: HeadersInit = init.body === undefined ? {} : { "content-type": "application/json" }
  const response = await fetch(`/api/designs${path}`, { ...init, headers })
  if (response.status === 404) throw new Response("Design not found", { status: 404 })
  if (!response.ok) throw new Error(`Design request failed: ${response.status} ${await response.text()}`)
  return (response.status === 204 ? undefined : await response.json()) as T
}

export const designsApi = {
  list: () => request<ReadonlyArray<SavedDesignSummary>>(""),
  get: (id: string) => request<SavedDesign>(`/${id}`),
  create: (name: string, design: Design) =>
    request<SavedDesign>("", { method: "POST", body: JSON.stringify({ name, design }) }),
  save: (id: string, design: Design, thumbnail: string | null) =>
    request<SavedDesign>(`/${id}`, { method: "PUT", body: JSON.stringify({ design, thumbnail }) }),
  saveOnPageExit: (id: string, design: Design) =>
    request<SavedDesign>(`/${id}`, { method: "PUT", body: JSON.stringify({ design, thumbnail: null }), keepalive: true }),
  rename: (id: string, name: string) =>
    request<SavedDesign>(`/${id}`, { method: "PATCH", body: JSON.stringify({ name }) }),
  duplicate: (id: string) => request<SavedDesign>(`/${id}/duplicate`, { method: "POST" }),
  remove: (id: string) => request<void>(`/${id}`, { method: "DELETE" }),
}
