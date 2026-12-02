import { expect, test, type Page } from "@playwright/test"

const ZOOM = 0.5
const MARGIN = 72
const FRONT = { width: 864, height: 1152 }

const frontLayers = (page: Page) => page.evaluate(() => window.accorEditor?.design().printAreas.front ?? [])
const shapeLayers = async (page: Page) =>
  (await frontLayers(page)).flatMap((layer) => (layer.kind === "shape" ? [layer] : []))
const canvasObjects = (page: Page) => page.evaluate(() => window.accorEditor?.canvasObjects() ?? [])
const canvas = (page: Page) => page.getByLabel("Front Print Area").locator("canvas").first()

const toScreen = async (page: Page, x: number, y: number, zoom = ZOOM) => {
  const box = await canvas(page).boundingBox()
  if (box === null) throw new Error("no canvas")
  return { x: box.x + (MARGIN + x) * zoom, y: box.y + (MARGIN + y) * zoom }
}

const layerCentre = async (page: Page, index: number) => {
  const layer = (await frontLayers(page))[index]
  if (layer === undefined) throw new Error(`no Layer ${index}`)
  return toScreen(page, layer.left, layer.top)
}

const newDesign = async (page: Page) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
}

const addShape = (page: Page, name: string) =>
  page.getByRole("group", { name: "Add shape" }).getByRole("button", { name }).click()

const arrange = (page: Page, name: string) =>
  page.getByRole("group", { name: "Arrange" }).getByRole("button", { name }).click()

const nudge = async (page: Page, dx: number, dy: number) => {
  for (const [key, count] of [
    [dx < 0 ? "Shift+ArrowLeft" : "Shift+ArrowRight", Math.abs(dx) / 10],
    [dy < 0 ? "Shift+ArrowUp" : "Shift+ArrowDown", Math.abs(dy) / 10],
  ] as const) {
    for (let step = 0; step < count; step++) await page.keyboard.press(key)
  }
}

const threeSpreadShapes = async (page: Page) => {
  await newDesign(page)
  await addShape(page, "Rectangle")
  await nudge(page, -300, -300)
  await addShape(page, "Circle")
  await nudge(page, 100, 100)
  await addShape(page, "Rectangle")
  await nudge(page, 300, 400)
}

const selectAll = async (page: Page) => {
  const corner = await toScreen(page, -60, -60)
  const far = await toScreen(page, FRONT.width + 60, FRONT.height + 60)
  await page.mouse.move(corner.x, corner.y)
  await page.mouse.down()
  await page.mouse.move(far.x, far.y, { steps: 6 })
  await page.mouse.up()
}

test("aligns and distributes a multi-selection", async ({ page }) => {
  await threeSpreadShapes(page)
  await selectAll(page)
  await expect(page.getByRole("list", { name: "Layers" }).locator("button[aria-pressed=true]")).toHaveCount(3)

  await arrange(page, "Align left")
  const left = await shapeLayers(page)
  expect(new Set(left.map(({ left, width }) => Math.round(left - width / 2))).size).toBe(1)

  await arrange(page, "Distribute vertically")
  const distributed = (await shapeLayers(page)).map(({ top, height }) => ({ top: top - height / 2, bottom: top + height / 2 }))
  const sorted = distributed.toSorted((a, b) => a.top - b.top)
  expect(sorted[1]!.top - sorted[0]!.bottom).toBeCloseTo(sorted[2]!.top - sorted[1]!.bottom, 0)
  await expect.poll(async () => (await canvasObjects(page)).map(({ top }) => Math.round(top))).toEqual(
    (await frontLayers(page)).map(({ top }) => Math.round(top)),
  )
})

test("distribute with two Layers changes nothing", async ({ page }) => {
  await newDesign(page)
  await addShape(page, "Rectangle")
  await addShape(page, "Circle")
  await nudge(page, 200, 200)
  await selectAll(page)
  const before = await frontLayers(page)
  await arrange(page, "Distribute horizontally")
  await arrange(page, "Distribute vertically")
  expect(await frontLayers(page)).toEqual(before)
})

test("aligns a single Layer to the Print Area", async ({ page }) => {
  await newDesign(page)
  await addShape(page, "Rectangle")
  await arrange(page, "Align right")
  await arrange(page, "Align top")
  const [rectangle] = await shapeLayers(page)
  expect(rectangle!.left + rectangle!.width / 2).toBeCloseTo(FRONT.width, 0)
  expect(rectangle!.top - rectangle!.height / 2).toBeCloseTo(0, 0)
})

test("snaps a dragged Layer to the Print Area centre and shows a guide", async ({ page }) => {
  await newDesign(page)
  await addShape(page, "Circle")
  await nudge(page, 100, 100)
  const start = await layerCentre(page, 0)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x - 30, start.y - 30, { steps: 4 })
  await page.mouse.move(start.x - 48, start.y - 52, { steps: 4 })
  expect(await page.evaluate(() => window.accorEditor?.canvasGuides())).toEqual({ x: FRONT.width / 2, y: FRONT.height / 2 })
  await page.mouse.up()
  const [circle] = await frontLayers(page)
  expect(circle!.left).toBeCloseTo(FRONT.width / 2, 5)
  expect(circle!.top).toBeCloseTo(FRONT.height / 2, 5)
  expect(await page.evaluate(() => window.accorEditor?.canvasGuides())).toEqual({ x: null, y: null })
})

test("snaps to another Layer's edge", async ({ page }) => {
  await newDesign(page)
  await addShape(page, "Rectangle")
  await addShape(page, "Circle")
  await nudge(page, 0, 300)
  const [rectangle] = await shapeLayers(page)
  const start = await layerCentre(page, 1)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 50, start.y, { steps: 4 })
  await page.mouse.move(start.x + 70, start.y, { steps: 4 })
  await page.mouse.up()
  expect((await shapeLayers(page))[1]!.left).toBeCloseTo(rectangle!.left + rectangle!.width / 2, 5)
})

test("zoom and pan leave the Design unchanged", async ({ page }) => {
  await newDesign(page)
  await addShape(page, "Rectangle")
  const before = await page.evaluate(() => window.accorEditor?.design())
  const zoomLevel = page.getByLabel("Zoom level")
  await expect(zoomLevel).toHaveText("50%")
  await page.getByRole("button", { name: "Zoom in" }).click()
  await page.getByRole("button", { name: "Zoom in" }).click()
  await expect(zoomLevel).toHaveText("100%")
  await expect.poll(() => page.evaluate(() => window.accorEditor?.canvasScene().zoom)).toBe(1)
  const viewport = page.getByLabel("Front Print Area")
  await viewport.evaluate((element) => element.scrollTo(200, 300))
  expect(await viewport.evaluate((element) => [element.scrollLeft, element.scrollTop])).toEqual([200, 300])
  await page.getByRole("button", { name: "Zoom out" }).click()
  await page.getByRole("button", { name: "Reset zoom" }).click()
  await expect(zoomLevel).toHaveText("50%")
  expect(await page.evaluate(() => window.accorEditor?.design())).toEqual(before)
})

test("shortcuts undo, redo, duplicate, nudge and delete, but not while typing", async ({ page }) => {
  await newDesign(page)
  await addShape(page, "Rectangle")
  const [original] = await frontLayers(page)

  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Shift+ArrowDown")
  expect((await frontLayers(page))[0]).toMatchObject({ left: original!.left + 1, top: original!.top + 10 })

  await page.keyboard.press("Control+z")
  await page.keyboard.press("Control+z")
  expect((await frontLayers(page))[0]).toMatchObject({ left: original!.left, top: original!.top })
  await page.keyboard.press("Control+Shift+z")
  await page.keyboard.press("Control+y")
  expect((await frontLayers(page))[0]).toMatchObject({ left: original!.left + 1, top: original!.top + 10 })

  await page.keyboard.press("Control+d")
  await expect.poll(async () => (await frontLayers(page)).length).toBe(2)
  await page.keyboard.press("Delete")
  await expect.poll(async () => (await frontLayers(page)).length).toBe(1)

  await page.getByRole("button", { name: "Add text" }).click()
  const field = page.getByLabel("Text", { exact: true })
  await field.click()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Backspace")
  await page.keyboard.press("Control+z")
  await page.keyboard.press("Control+d")
  const layers = await frontLayers(page)
  expect(layers).toHaveLength(2)
  expect(layers[1]!.left).toBe(FRONT.width / 2)
})
