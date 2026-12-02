import { readFile } from "node:fs/promises"
import { expect, test, type Download, type Page } from "@playwright/test"

const pngFacts = (page: Page, bytes: Buffer) =>
  page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([data], { type: "image/png" }))
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, 0, bitmap.width, bitmap.height).data
    let opaque = 0
    for (let index = 3; index < pixels.length; index += 4) if (pixels[index]! > 0) opaque++
    return { width: bitmap.width, height: bitmap.height, cornerAlpha: pixels[3], opaque }
  }, bytes.toString("base64"))

test("downloads an SVG and a 300 DPI transparent PNG for each Print Area with artwork", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Use Dog mom" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  await expect(page.getByRole("list", { name: "Layers" }).getByRole("listitem").first()).toBeVisible()

  const downloads: Download[] = []
  page.on("download", (download) => downloads.push(download))
  await page.getByRole("button", { name: "Download Print Files" }).click()
  await expect.poll(() => downloads.length, { timeout: 30_000 }).toBe(4)

  const byName = new Map(downloads.map((download) => [download.suggestedFilename(), download]))
  expect([...byName.keys()].sort()).toEqual(["Dog mom - Front.png", "Dog mom - Front.svg", "Dog mom - Left sleeve.png", "Dog mom - Left sleeve.svg"])

  const frontSvg = await readFile(await byName.get("Dog mom - Front.svg")!.path(), "utf8")
  expect(frontSvg).toContain('width="12in"')
  expect(frontSvg).toMatch(/@font-face\{font-family:"[^"]+";src:url\(data:font\/ttf;base64,/)

  const sizes = { "Dog mom - Front.png": [3600, 4800], "Dog mom - Left sleeve.png": [1200, 1200] }
  for (const [name, [width, height]] of Object.entries(sizes)) {
    const facts = await pngFacts(page, await readFile(await byName.get(name)!.path()))
    expect(facts).toMatchObject({ width, height, cornerAlpha: 0 })
    expect(facts.opaque).toBeGreaterThan(0)
  }
})

test("renders curved text into the Print Files", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "Use Adventure club" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  await expect(page.getByRole("list", { name: "Layers" }).getByRole("button", { name: "ADVENTURE CLUB" })).toBeVisible()

  const pngDownload = page.waitForEvent("download", (download) => download.suggestedFilename().endsWith(".png"))
  await page.getByRole("button", { name: "Download Print Files" }).click()
  const facts = await pngFacts(page, await readFile(await (await pngDownload).path()))
  expect(facts).toMatchObject({ width: 3600, height: 4800, cornerAlpha: 0 })
  expect(facts.opaque).toBeGreaterThan(0)
})

test("offers no Print Files for a Design with no artwork", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("button", { name: "New design" }).click()
  await expect(page).toHaveURL(/\/designs\//)
  await expect(page.getByRole("button", { name: "Download Print Files" })).toBeDisabled()
})
