import { expect, test, type Page } from "@playwright/test"

const designLayer = async (page: Page) => {
  const layer = await page.evaluate(() => window.accorEditor?.design().printAreas.front[0])
  return layer?.kind === "text" ? layer : undefined
}
const canvasStyle = (page: Page) => page.evaluate(() => window.accorEditor?.canvasTextStyles()[0])

const commitNumber = async (page: Page, label: string, value: number) => {
  const field = page.getByRole("spinbutton", { name: label, exact: true })
  await field.fill(String(value))
  await field.press("Enter")
}

test("styles a text Layer from the panel, with each change undoable", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await page.getByRole("button", { name: "Add text" }).click()
  await expect.poll(async () => (await canvasStyle(page))?.visible).toBe(true)
  expect(await page.evaluate(() => document.fonts.check('16px "Roboto"'))).toBe(true)

  await page.getByRole("combobox", { name: "Font" }).selectOption("Pacifico")
  await expect.poll(async () => (await canvasStyle(page))?.fontFamily).toBe("Pacifico")
  await expect.poll(async () => (await canvasStyle(page))?.visible).toBe(true)
  expect(await page.evaluate(() => document.fonts.check('16px "Pacifico"'))).toBe(true)

  await commitNumber(page, "Size", 40)
  await page.getByLabel("Colour", { exact: true }).fill("#ff0000")
  await commitNumber(page, "Letter spacing", 200)
  await page.getByRole("group", { name: "Alignment" }).getByRole("button", { name: "Right" }).click()
  await commitNumber(page, "Outline width", 3)
  await page.getByLabel("Outline colour").fill("#00ff00")
  await page.getByRole("checkbox", { name: "Shadow" }).check()
  await commitNumber(page, "Shadow blur", 10)

  expect(await designLayer(page)).toMatchObject({
    fontFamily: "Pacifico",
    fontSize: 40,
    fill: "#ff0000",
    letterSpacing: 200,
    textAlign: "right",
    arc: 0,
    outlineWidth: 3,
    outlineColour: "#00ff00",
    shadow: { colour: "#000000", blur: 10, offsetX: 4, offsetY: 4 },
  })
  expect(await canvasStyle(page)).toMatchObject({
    visible: true,
    fontFamily: "Pacifico",
    fontSize: 40,
    fill: "#ff0000",
    charSpacing: 200,
    textAlign: "right",
    curved: false,
    stroke: "#00ff00",
    strokeWidth: 6,
    shadow: { color: "#000000", blur: 10, offsetX: 4, offsetY: 4 },
  })

  await commitNumber(page, "Curve angle", 90)
  await expect.poll(async () => (await canvasStyle(page))?.curved).toBe(true)
  await commitNumber(page, "Curve angle", 0)
  await expect.poll(async () => (await canvasStyle(page))?.curved).toBe(false)

  const undoButton = page.getByRole("button", { name: "Undo" })
  await undoButton.click()
  await expect.poll(async () => (await canvasStyle(page))?.curved).toBe(true)
  await undoButton.click()
  await undoButton.click()
  await expect.poll(async () => (await designLayer(page))?.shadow?.blur).toBe(6)
  await undoButton.click()
  await expect.poll(async () => (await canvasStyle(page))?.shadow).toBeNull()
  await expect(page.getByRole("checkbox", { name: "Shadow" })).not.toBeChecked()
})

test("keeps text styling after reopening the Design", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await page.getByRole("button", { name: "Add text" }).click()
  await page.getByRole("combobox", { name: "Font" }).selectOption("Bebas Neue")
  await commitNumber(page, "Curve angle", -120)
  await expect(page.getByRole("status")).toHaveText("All changes saved")
  await page.reload()
  await expect.poll(async () => (await designLayer(page))?.fontFamily).toBe("Bebas Neue")
  expect((await designLayer(page))?.arc).toBe(-120)
  await page.getByRole("list", { name: "Layers" }).getByRole("button").click()
  await expect(page.getByRole("combobox", { name: "Font" })).toHaveValue("Bebas Neue")
  await expect.poll(async () => (await canvasStyle(page))).toMatchObject({ visible: true, curved: true })
})
