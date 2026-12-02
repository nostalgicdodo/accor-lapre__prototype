import { expect, test, type Page } from "@playwright/test"

const editorState = (page: Page) =>
  page.evaluate(() => {
    const editor = window.accorEditor!
    return {
      garmentColour: editor.design().garmentColour,
      printAreas: editor.design().printAreas,
      canvasLayerIds: editor.canvasLayers().map((layer) => layer.id),
      scene: editor.canvasScene(),
    }
  })

const addText = async (page: Page, text: string) => {
  await page.getByRole("button", { name: "Add text" }).click()
  const textField = page.getByRole("textbox", { name: "Text" })
  await textField.fill(text)
  await textField.press("Enter")
}

test("switches Print Areas, each keeping its own Layers, and changes the Garment Colour", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  const layerList = page.getByRole("list", { name: "Layers" })
  const printAreas = page.getByRole("group", { name: "Print Area" })

  await expect(printAreas.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "true")
  expect((await editorState(page)).scene.boundary).toEqual({ left: 0, top: 0, width: 864, height: 1152 })
  await addText(page, "On the front")

  await printAreas.getByRole("button", { name: "Left sleeve" }).click()
  await expect(page.getByLabel("Left sleeve Print Area")).toBeVisible()
  await expect(layerList.getByRole("button")).toHaveCount(0)
  let state = await editorState(page)
  expect(state.canvasLayerIds).toEqual([])
  expect(state.scene.boundary).toEqual({ left: 0, top: 0, width: 288, height: 288 })

  await addText(page, "On the sleeve")
  state = await editorState(page)
  expect(state.canvasLayerIds).toEqual(state.printAreas.leftSleeve.map((layer) => layer.id))
  expect(state.printAreas.front.map((layer) => layer.kind === "text" && layer.text)).toEqual(["On the front"])

  await printAreas.getByRole("button", { name: "Front" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["On the front"])
  state = await editorState(page)
  expect(state.canvasLayerIds).toEqual(state.printAreas.front.map((layer) => layer.id))

  expect(state.scene.background).toBe("#ffffff")
  await page.getByRole("combobox", { name: "Garment Colour" }).selectOption({ label: "Navy" })
  state = await editorState(page)
  expect(state.garmentColour).toBe("navy")
  expect(state.scene.background).toBe("#1f2a44")

  await page.getByRole("button", { name: "Undo" }).click()
  await expect(page.getByRole("combobox", { name: "Garment Colour" })).toHaveValue("white")
  expect((await editorState(page)).scene.background).toBe("#ffffff")
  await expect(page.getByRole("status")).toHaveText("All changes saved")

  await page.reload()
  await printAreas.getByRole("button", { name: "Left sleeve" }).click()
  await expect(layerList.getByRole("button")).toHaveText(["On the sleeve"])
})

test("opens a Design saved with a hex Garment Colour", async ({ page }) => {
  const design = { garmentColour: "#ffffff", printAreas: { front: [], back: [], leftSleeve: [], rightSleeve: [] } }
  const response = await page.request.post("/api/designs", { data: { name: "Old design", design } })
  const { id } = (await response.json()) as { id: string }
  await page.goto(`/designs/${id}`)
  await expect(page.getByRole("combobox", { name: "Garment Colour" })).toHaveValue("white")
})

test("keeps a text edit in progress on the canvas when switching Print Area", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  await addText(page, "Before")

  const box = (await page.locator("canvas.upper-canvas").boundingBox())!
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await page.keyboard.press("ControlOrMeta+A")
  await page.keyboard.type("Edited on front")
  await page.getByRole("group", { name: "Print Area" }).getByRole("button", { name: "Back" }).click()

  await expect(page.getByLabel("Back Print Area")).toBeVisible()
  const state = await editorState(page)
  expect(state.printAreas.front.map((layer) => layer.kind === "text" && layer.text)).toEqual(["Edited on front"])
  expect(state.printAreas.back).toEqual([])
})
