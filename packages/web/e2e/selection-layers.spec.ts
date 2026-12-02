import { expect, test, type Page } from "@playwright/test"

const ZOOM = 0.5
const MARGIN = 72

const frontLayers = (page: Page) => page.evaluate(() => window.accorEditor?.design().printAreas.front ?? [])
const canvasObjects = (page: Page) => page.evaluate(() => window.accorEditor?.canvasObjects() ?? [])

const toScreen = async (page: Page, x: number, y: number) => {
  const box = await page.getByLabel("Front Print Area").locator("canvas").first().boundingBox()
  if (box === null) throw new Error("no canvas")
  return { x: box.x + (MARGIN + x) * ZOOM, y: box.y + (MARGIN + y) * ZOOM }
}

const layerCentre = async (page: Page, index: number) => {
  const layer = (await frontLayers(page))[index]
  if (layer === undefined) throw new Error(`no Layer ${index}`)
  return toScreen(page, layer.left, layer.top)
}

const drag = async (page: Page, from: { x: number; y: number }, by: { x: number; y: number }) => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + by.x / 2, from.y + by.y / 2, { steps: 4 })
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 4 })
  await page.mouse.up()
}

const clickAt = async (page: Page, point: { x: number; y: number }, shift = false) => {
  if (shift) await page.keyboard.down("Shift")
  await page.mouse.click(point.x, point.y)
  if (shift) await page.keyboard.up("Shift")
}

const pressed = async (page: Page) => {
  const buttons = page.getByRole("list", { name: "Layers" }).locator("button[aria-pressed=true]")
  return (await buttons.allTextContents()).sort()
}

const expectCanvasMatchesDesign = async (page: Page) => {
  await expect
    .poll(async () => (await canvasObjects(page)).map(({ id, left, top }) => ({ id, left: Math.round(left), top: Math.round(top) })))
    .toEqual((await frontLayers(page)).map(({ id, left, top }) => ({ id, left: Math.round(left), top: Math.round(top) })))
}

const threeShapes = async (page: Page) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  const shapes = page.getByRole("group", { name: "Add shape" })
  await shapes.getByRole("button", { name: "Rectangle" }).click()
  await drag(page, await layerCentre(page, 0), { x: -150, y: 0 })
  await shapes.getByRole("button", { name: "Circle" }).click()
  await drag(page, await layerCentre(page, 1), { x: 150, y: 0 })
  await shapes.getByRole("button", { name: "Star" }).click()
  await drag(page, await layerCentre(page, 2), { x: 0, y: 150 })
  await expectCanvasMatchesDesign(page)
}

test("selects several Layers by shift-click and by drag-box", async ({ page }) => {
  await threeShapes(page)
  await clickAt(page, await layerCentre(page, 0))
  await clickAt(page, await layerCentre(page, 1), true)
  await expect.poll(() => pressed(page)).toEqual(["Circle", "Rectangle"])

  const corner = await toScreen(page, -60, -60)
  await clickAt(page, corner)
  await expect.poll(() => pressed(page)).toEqual([])
  const star = await layerCentre(page, 2)
  await drag(page, corner, { x: star.x - corner.x + 120, y: star.y - corner.y + 120 })
  await expect.poll(() => pressed(page)).toEqual(["Circle", "Rectangle", "Star"])
})

test("groups, moves and ungroups Layers without shifting them", async ({ page }) => {
  await threeShapes(page)
  const before = await frontLayers(page)
  await clickAt(page, await layerCentre(page, 0))
  await clickAt(page, await layerCentre(page, 2), true)
  await page.getByRole("button", { name: "Group", exact: true }).click()

  const grouped = await frontLayers(page)
  expect(grouped.map(({ id }) => id)).toEqual([before[1]!.id, before[0]!.id, before[2]!.id])
  expect(grouped[1]!.groupId).not.toBeNull()
  expect(grouped[2]!.groupId).toBe(grouped[1]!.groupId)
  await expectCanvasMatchesDesign(page)

  await clickAt(page, await toScreen(page, -60, -60))
  await clickAt(page, await layerCentre(page, 1))
  await expect.poll(() => pressed(page)).toEqual(["Rectangle", "Star"])
  await drag(page, await layerCentre(page, 1), { x: 0, y: -40 })
  await expect.poll(async () => (await frontLayers(page))[1]!.top).toBeCloseTo(grouped[1]!.top - 80, 0)
  const moved = await frontLayers(page)
  expect(moved[2]!.top).toBeCloseTo(grouped[2]!.top - 80, 0)
  expect(moved[0]!.top).toBe(grouped[0]!.top)

  await page.getByRole("button", { name: "Ungroup" }).click()
  const ungrouped = await frontLayers(page)
  expect(ungrouped.map(({ groupId }) => groupId)).toEqual([null, null, null])
  expect(ungrouped.map(({ left, top }) => [left, top])).toEqual(moved.map(({ left, top }) => [left, top]))
  await expectCanvasMatchesDesign(page)

  await page.getByRole("button", { name: "Undo" }).click()
  await expect.poll(async () => (await frontLayers(page))[1]!.groupId).not.toBeNull()
})

test("reorders Layers from the layer list, matching the canvas stack", async ({ page }) => {
  await threeShapes(page)
  const layerList = page.getByRole("list", { name: "Layers" })
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Circle", "Rectangle"])

  await layerList.getByRole("button", { name: "Rectangle" }).click()
  await page.getByRole("button", { name: "Bring forward" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Rectangle", "Circle"])
  await page.getByRole("button", { name: "Bring to front" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Rectangle", "Star", "Circle"])
  await layerList.getByRole("button", { name: "Star" }).click()
  await page.getByRole("button", { name: "Send to back" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Rectangle", "Circle", "Star"])
  await page.getByRole("button", { name: "Bring forward" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Rectangle", "Star", "Circle"])
  await page.getByRole("button", { name: "Send backward" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Rectangle", "Circle", "Star"])

  const ids = (await frontLayers(page)).map(({ id }) => id)
  await expect.poll(async () => (await canvasObjects(page)).map(({ id }) => id)).toEqual(ids)
})

test("hides and locks Layers", async ({ page }) => {
  await threeShapes(page)
  await page.getByRole("checkbox", { name: "Hide Star" }).check()
  await expect.poll(async () => (await canvasObjects(page))[2]?.visible).toBe(false)
  await expect.poll(async () => (await frontLayers(page))[2]?.hidden).toBe(true)

  await page.getByRole("checkbox", { name: "Lock Rectangle" }).check()
  await expect.poll(async () => (await canvasObjects(page))[0]?.selectable).toBe(false)
  await clickAt(page, await layerCentre(page, 1))
  await expect.poll(() => pressed(page)).toEqual(["Circle"])
  await clickAt(page, await layerCentre(page, 0))
  await expect.poll(() => pressed(page)).toEqual([])
  const corner = await toScreen(page, -60, -60)
  const circle = await layerCentre(page, 1)
  await drag(page, corner, { x: circle.x - corner.x + 100, y: circle.y - corner.y + 100 })
  await expect.poll(() => pressed(page)).toEqual(["Circle"])
  await clickAt(page, await toScreen(page, -60, -60))
  await drag(page, corner, { x: circle.x - corner.x + 100, y: circle.y - corner.y + 300 })
  await expect.poll(() => pressed(page)).toEqual(["Circle"])

  await page.getByRole("checkbox", { name: "Hide Star" }).uncheck()
  await page.getByRole("checkbox", { name: "Lock Rectangle" }).uncheck()
  await expect.poll(async () => (await canvasObjects(page)).map(({ visible, selectable }) => visible && selectable)).toEqual([true, true, true])
})

test("duplicates and deletes one or many Layers", async ({ page }) => {
  await threeShapes(page)
  const layerList = page.getByRole("list", { name: "Layers" })
  await layerList.getByRole("button", { name: "Circle" }).click()
  await page.getByRole("button", { name: "Duplicate" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Circle", "Circle", "Rectangle"])
  const [, original, copy] = await frontLayers(page)
  expect(copy!.left).toBe(original!.left + 18)
  await expect.poll(() => canvasObjects(page)).toHaveLength(4)

  await layerList.getByRole("button", { name: "Star" }).click({ modifiers: ["Shift"] })
  await expect.poll(() => pressed(page)).toEqual(["Circle", "Star"])
  await page.getByRole("button", { name: "Duplicate" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Circle", "Star", "Circle", "Circle", "Rectangle"])

  await page.getByRole("button", { name: "Delete", exact: true }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Circle", "Circle", "Rectangle"])
  await layerList.getByRole("button", { name: "Rectangle" }).click()
  await page.keyboard.press("Delete")
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Circle", "Circle"])
  await expect.poll(() => canvasObjects(page)).toHaveLength(3)

  await page.getByRole("button", { name: "Undo" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["Star", "Circle", "Circle", "Rectangle"])
})
