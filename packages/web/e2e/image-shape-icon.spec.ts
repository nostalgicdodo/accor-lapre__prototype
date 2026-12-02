import { expect, test, type Page } from "@playwright/test"

const frontLayers = (page: Page) => page.evaluate(() => window.accorEditor?.design().printAreas.front ?? [])
const canvasObjects = (page: Page) => page.evaluate(() => window.accorEditor?.canvasObjects() ?? [])

const pngOfSize = (page: Page, width: number, height: number) =>
  page.evaluate(
    ([width, height]) => {
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext("2d")!
      context.fillStyle = "#c0392b"
      context.fillRect(0, 0, width, height)
      return canvas.toDataURL("image/png").split(",")[1]!
    },
    [width, height] as const,
  )

const newDesign = async (page: Page) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
}

test("uploads a PNG as an image Layer that is saved with the Design", async ({ page }) => {
  await newDesign(page)
  const png = await pngOfSize(page, 40, 20)
  await page.getByLabel("Add image").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") })

  await expect(page.getByRole("list", { name: "Layers" }).getByRole("button", { name: "Image" })).toBeVisible()
  const [layer] = await frontLayers(page)
  expect(layer).toMatchObject({ kind: "image", width: 40, height: 20, opacity: 1 })
  await expect.poll(async () => (await canvasObjects(page))[0]?.drawn).toBe(true)

  await expect(page.getByRole("status")).toHaveText("All changes saved")
  await page.reload()
  await expect.poll(async () => (await frontLayers(page))[0]).toEqual(layer)
  await expect.poll(async () => (await canvasObjects(page))[0]).toMatchObject({ kind: "image", drawn: true })
})

test("adds and recolours each shape, and fades a Layer between opacity 0 and 1", async ({ page }) => {
  await newDesign(page)
  const shapes = page.getByRole("group", { name: "Add shape" })
  for (const name of ["Rectangle", "Circle", "Star", "Line"]) await shapes.getByRole("button", { name }).click()

  await expect.poll(async () => (await canvasObjects(page)).map(({ kind }) => kind)).toEqual(["shape", "shape", "shape", "shape"])
  expect((await frontLayers(page)).map((layer) => layer.kind === "shape" && layer.shape)).toEqual(["rectangle", "circle", "star", "line"])

  const layerList = page.getByRole("list", { name: "Layers" })
  for (const [index, name] of ["Rectangle", "Circle", "Star", "Line"].entries()) {
    await layerList.getByRole("button", { name }).click()
    await page.getByLabel("Colour", { exact: true }).fill("#ff0000")
    await expect.poll(async () => (await canvasObjects(page))[index]?.fill).toBe("#ff0000")
  }

  await layerList.getByRole("button", { name: "Star" }).click()
  const opacity = page.getByRole("slider", { name: "Opacity" })
  await opacity.fill("0")
  await expect.poll(async () => (await canvasObjects(page))[2]?.opacity).toBe(0)
  expect((await frontLayers(page))[2]?.opacity).toBe(0)
  await expect(layerList.getByRole("button", { name: "Star" })).toBeVisible()

  await opacity.fill("100")
  await expect.poll(async () => (await canvasObjects(page))[2]?.opacity).toBe(1)
  expect((await frontLayers(page))[2]?.opacity).toBe(1)

  await page.getByRole("button", { name: "Undo" }).click()
  await expect.poll(async () => (await canvasObjects(page))[2]?.opacity).toBe(0)
})

test("searches icons and adds one as a recolourable vector Layer", async ({ page }) => {
  await newDesign(page)
  await page.getByRole("searchbox", { name: "Icons" }).fill("heart")
  await page.getByRole("button", { name: "Search" }).click()
  const results = page.getByRole("list", { name: "Icon results" })
  await expect(results.getByRole("button").first()).toBeVisible()
  await results.getByRole("button", { name: "mdi:heart", exact: true }).click()

  await expect(page.getByRole("list", { name: "Layers" }).getByRole("button", { name: "mdi:heart" })).toBeVisible()
  expect((await frontLayers(page))[0]).toMatchObject({ kind: "vector", name: "mdi:heart" })
  await expect.poll(async () => (await canvasObjects(page))[0]).toMatchObject({ kind: "vector", drawn: true, fill: "#000000" })

  await page.getByLabel("Colour", { exact: true }).fill("#00aa00")
  await expect.poll(async () => (await canvasObjects(page))[0]).toMatchObject({ fill: "#00aa00", drawn: true })
})
