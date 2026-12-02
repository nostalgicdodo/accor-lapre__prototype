import { expect, test } from "@playwright/test"

test("starts an editable Design from a Template", async ({ page }) => {
  await page.goto("/")
  const gallery = page.getByRole("list", { name: "Templates" })
  await expect(gallery.getByRole("listitem")).toHaveCount(12)
  const jersey = gallery.getByRole("listitem", { name: "Team jersey" })
  await expect(jersey.locator("canvas").first()).toBeVisible()

  await jersey.getByRole("button", { name: "Use Team jersey" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  const layerList = page.getByRole("list", { name: "Layers" })
  await expect(layerList.getByRole("button", { name: "TIGERS" })).toBeVisible()

  await layerList.getByRole("button", { name: "TIGERS" }).click()
  const textField = page.getByRole("textbox", { name: "Text" })
  await textField.fill("LIONS")
  await textField.press("Enter")
  await expect(layerList.getByRole("button", { name: "LIONS" })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.accorEditor?.canvasLayers().map(({ text }) => text))).toEqual(["LIONS"])

  await page.getByRole("group", { name: "Print Area" }).getByRole("button", { name: "Back" }).click()
  await expect(layerList.getByRole("button", { name: "23" })).toBeVisible()

  await expect(page.getByRole("status")).toHaveText("All changes saved")
  await page.getByRole("link", { name: "My designs" }).click()
  await expect(page.getByRole("list", { name: "Designs" }).getByRole("listitem", { name: "Team jersey", exact: true })).toBeVisible()
})

test("curved text with letter spacing keeps its letters in reading order", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Use Adventure club" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  const curvedLefts = () =>
    page.evaluate(() => window.accorEditor?.canvasTextStyles().find(({ curved, visible }) => curved && visible)?.curvedGlyphLefts ?? [])
  await expect.poll(async () => (await curvedLefts()).length).toBe("ADVENTURE CLUB".length)
  const lefts = await curvedLefts()
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b))
})
