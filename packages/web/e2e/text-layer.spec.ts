import { expect, test, type Page } from "@playwright/test"

const designLayers = (page: Page) => page.evaluate(() => window.accorEditor?.design().printAreas.front ?? [])
const canvasLayers = (page: Page) => page.evaluate(() => window.accorEditor?.canvasLayers() ?? [])

const expectCanvasMatchesDesign = async (page: Page) => {
  const design = await designLayers(page)
  const canvas = await canvasLayers(page)
  expect(canvas).toEqual(
    design.flatMap((layer) => {
      if (layer.kind !== "text") return []
      const { id, text, left, top, scaleX, scaleY, angle } = layer
      return [{ id, text, left, top, scaleX, scaleY, angle }]
    }),
  )
}

test("adds, edits, moves and undoes a text Layer on the front Print Area", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  const layerList = page.getByRole("list", { name: "Layers" })
  await expect(layerList.getByRole("button")).toHaveCount(0)

  await page.getByRole("button", { name: "Add text" }).click()
  await expect(layerList.getByRole("button", { name: "Your text" })).toBeVisible()
  await expectCanvasMatchesDesign(page)

  const textField = page.getByRole("textbox", { name: "Text" })
  await textField.fill("Hello Lapré")
  await textField.press("Enter")
  await expect(layerList.getByRole("button", { name: "Hello Lapré" })).toBeVisible()
  await expectCanvasMatchesDesign(page)

  const box = (await page.locator("canvas.upper-canvas").boundingBox())!
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.dblclick(centre.x, centre.y)
  await page.keyboard.press("ControlOrMeta+A")
  await page.keyboard.type("On canvas")
  await page.keyboard.press("Escape")
  await expect(layerList.getByRole("button", { name: "On canvas" })).toBeVisible()
  await expectCanvasMatchesDesign(page)

  await page.getByRole("button", { name: "Undo" }).click()
  await expect(layerList.getByRole("button", { name: "Hello Lapré" })).toBeVisible()
  await expectCanvasMatchesDesign(page)

  const [before] = await designLayers(page)
  await page.mouse.move(centre.x, centre.y)
  await page.mouse.down()
  await page.mouse.move(centre.x + 40, centre.y + 60, { steps: 5 })
  await page.mouse.up()
  await expect.poll(async () => (await designLayers(page))[0]?.left).toBeCloseTo(before!.left + 80, 0)
  expect((await designLayers(page))[0]?.top).toBeCloseTo(before!.top + 120, 0)
  await expectCanvasMatchesDesign(page)

  const undoButton = page.getByRole("button", { name: "Undo" })
  await undoButton.click()
  expect((await designLayers(page))[0]).toEqual(before)
  await expectCanvasMatchesDesign(page)

  await undoButton.click()
  await expect(layerList.getByRole("button", { name: "Your text" })).toBeVisible()
  await expectCanvasMatchesDesign(page)

  await undoButton.click()
  await expect(layerList.getByRole("button")).toHaveCount(0)
  await expect(undoButton).toBeDisabled()
  await expectCanvasMatchesDesign(page)

  const redoButton = page.getByRole("button", { name: "Redo" })
  await redoButton.click()
  await redoButton.click()
  await expect(layerList.getByRole("button", { name: "Hello Lapré" })).toBeVisible()
  await expectCanvasMatchesDesign(page)
})
