import { expect, test, type Page } from "@playwright/test"

const createDesign = async (page: Page, name: string) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  const path = new URL(page.url()).pathname
  await page.getByRole("link", { name: "My designs" }).click()
  const card = page.getByRole("listitem").filter({ has: page.locator(`a[href="${path}"]`) })
  await card.getByRole("button", { name: "Rename" }).click()
  await card.getByRole("textbox", { name: "Name" }).fill(name)
  await card.getByRole("button", { name: "Save name" }).click()
  return page.getByRole("listitem", { name, exact: true })
}

const addText = async (page: Page, text: string) => {
  await page.getByRole("button", { name: "Add text" }).click()
  const textField = page.getByRole("textbox", { name: "Text" })
  await textField.fill(text)
  await textField.press("Enter")
  await expect(page.getByRole("status")).toHaveText("All changes saved")
}

test("autosaves edits so a reload restores the Design", async ({ page }) => {
  const card = await createDesign(page, "Reload me")
  await card.getByRole("link", { name: "Reload me", exact: true }).click()
  await addText(page, "Still here")

  await page.reload()
  await expect(page.getByRole("list", { name: "Layers" }).getByRole("button", { name: "Still here" })).toBeVisible()

  await page.getByRole("link", { name: "My designs" }).click()
  await expect(card.locator("img")).toHaveAttribute("src", /^data:image\/png/)

  await card.getByRole("link", { name: "Reload me", exact: true }).click()
  await page.getByRole("button", { name: "Add text" }).click()
  await page.getByRole("link", { name: "My designs" }).click()
  await card.getByRole("link", { name: "Reload me", exact: true }).click()
  await expect(page.getByRole("list", { name: "Layers" }).getByRole("button")).toHaveCount(2)
})

test("duplicates and deletes Designs from My designs", async ({ page }) => {
  const original = await createDesign(page, "Original")
  await original.getByRole("button", { name: "Duplicate" }).click()
  const copy = page.getByRole("listitem", { name: "Copy of Original", exact: true })
  await expect(copy).toBeVisible()
  const names = await page.getByRole("list", { name: "Designs" }).getByRole("listitem").evaluateAll((items) =>
    items.map((item) => item.getAttribute("aria-label")),
  )
  expect(names.indexOf("Copy of Original")).toBeLessThan(names.indexOf("Original"))

  await original.getByRole("button", { name: "Delete" }).click()
  await expect(original).toHaveCount(0)
  await page.reload()
  await expect(original).toHaveCount(0)
  await expect(copy).toBeVisible()

  await copy.getByRole("button", { name: "Delete" }).click()
  await expect(copy).toHaveCount(0)
})

test("downloads a Design file and imports it as an identical Design", async ({ page }) => {
  const card = await createDesign(page, "Round trip")
  await card.getByRole("link", { name: "Round trip", exact: true }).click()
  await addText(page, "Exported")
  const exported = await page.evaluate(() => window.accorEditor?.design())

  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: "Download Design file" }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe("Round trip.lapre.json")

  await page.getByRole("link", { name: "My designs" }).click()
  await page.getByLabel("Import design").setInputFiles(await download.path())
  await expect(page.getByRole("listitem", { name: "Round trip", exact: true })).toHaveCount(2)

  await page.getByRole("listitem", { name: "Round trip", exact: true }).first().getByRole("link", { name: "Round trip", exact: true }).click()
  await expect(page.getByRole("list", { name: "Layers" }).getByRole("button", { name: "Exported" })).toBeVisible()
  expect(await page.evaluate(() => window.accorEditor?.design())).toEqual(exported)
})
