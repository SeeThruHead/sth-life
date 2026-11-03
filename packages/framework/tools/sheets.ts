import { chromium, type Browser } from "playwright"
import { decode, encode } from "fast-png"
import pixelmatch from "pixelmatch"
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const args = new Map(
  process.argv
    .slice(2)
    .flatMap((arg, index, all) => (arg.startsWith("--") ? [[arg.slice(2), all[index + 1] ?? ""]] : []))
)
const base = args.get("storybook") ?? "http://localhost:6006"
const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-")
const out = args.get("out") ?? join(process.env["HOME"] ?? ".", "tmp/storybook-sheets", args.get("app") ?? "app", stamp)
const earlier = args.get("compare")
const only = args.get("only")

type Entry = { readonly id: string; readonly title: string; readonly name: string; readonly type?: string }

const index: { readonly entries: Record<string, Entry> } = await (await fetch(`${base}/index.json`)).json()
const matches = (entry: Entry) =>
  `${entry.id} ${entry.title} ${entry.name}`.toLowerCase().includes((only ?? "").toLowerCase())
const stories = Object.values(index.entries)
  .filter((entry) => entry.type !== "docs")
  .filter((entry) => (only === undefined ? entry.id.endsWith("--states") : matches(entry)))
  .sort((a, b) => a.id.localeCompare(b.id))

if (stories.length === 0) {
  console.error(
    only === undefined
      ? `no States stories found at ${base}; pass --only <words>`
      : `no story matches "${only}" at ${base}`
  )
  process.exit(1)
}

mkdirSync(join(out, "shots"), { recursive: true })

const views = [
  { key: "desktop", label: "Desktop · 1440", width: 1440, touch: false },
  { key: "phone", label: "Phone · 393", width: 393, touch: false },
  { key: "touch", label: "Touch · 1440", width: 1440, touch: true }
] as const

const shoot = async (browser: Browser, story: Entry, view: (typeof views)[number]): Promise<Buffer> => {
  const page = await browser.newPage({
    viewport: { width: view.width, height: 900 },
    deviceScaleFactor: 1,
    hasTouch: view.touch
  })
  await page.goto(`${base}/iframe.html?id=${story.id}&viewMode=story`)
  const sheet = page.locator("#storybook-root > *").first()
  await sheet.waitFor({ state: "attached", timeout: 60_000 })
  await page
    .waitForFunction(
      () => {
        const preview: unknown = Reflect.get(window, "__STORYBOOK_PREVIEW__")
        const renders: unknown =
          typeof preview === "object" && preview !== null ? Reflect.get(preview, "storyRenders") : []
        const phases = Array.isArray(renders)
          ? renders.map((render: unknown) =>
              typeof render === "object" && render !== null ? Reflect.get(render, "phase") : ""
            )
          : []
        return (
          phases.length > 0 &&
          phases.every((phase) => ["completed", "finished", "errored", "aborted"].includes(String(phase)))
        )
      },
      undefined,
      { timeout: 60_000 }
    )
    .catch(() => undefined)
  await page.waitForLoadState("networkidle")
  await page.addStyleTag({
    content:
      "*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }"
  })
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined))
  const settle = async (previous: string, tries: number): Promise<void> => {
    await page.waitForTimeout(300)
    const now = JSON.stringify(await sheet.boundingBox())
    if (now === previous || tries === 0) return
    return settle(now, tries - 1)
  }
  await settle("", 10)
  await page.waitForLoadState("networkidle")
  await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))))
  await page.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll("*")]
        .map((element) => getComputedStyle(element).backgroundImage)
        .flatMap((value) => [...value.matchAll(/url\("?([^")]+)"?\)/g)].map((match) => match[1] ?? ""))
        .filter((url) => url !== "")
        .map((url) => {
          const image = new Image()
          image.src = url
          return image.decode().catch(() => undefined)
        })
    )
  )
  const box = await sheet.boundingBox()
  const shoot_ = () =>
    box === null
      ? sheet.screenshot()
      : page.screenshot({
          fullPage: true,
          clip: { x: box.x, y: box.y, width: Math.ceil(box.width), height: Math.ceil(box.height) }
        })
  const steps = await page.evaluate(() => {
    const scrolls = (element: HTMLElement) =>
      element.scrollHeight > element.clientHeight + 1 &&
      ["auto", "scroll"].includes(getComputedStyle(element).overflowY)
    const onTop = (element: HTMLElement) => {
      const rect = element.getBoundingClientRect()
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + Math.min(rect.height, 200) / 2)
      return hit !== null && element.contains(hit)
    }
    const main = [...document.querySelectorAll<HTMLElement>("#storybook-root *")]
      .filter(scrolls)
      .filter(onTop)
      .sort((a, b) => b.scrollHeight - b.clientHeight - (a.scrollHeight - a.clientHeight))[0]
    if (main === undefined) return 1
    main.setAttribute("data-sheets-scroller", "")
    return Math.min(8, Math.ceil(main.scrollHeight / main.clientHeight))
  })
  const shots = await Array.from({ length: steps }, (_, step) => step).reduce<Promise<ReadonlyArray<Buffer>>>(
    async (done, step) => {
      const taken = await done
      await page.evaluate((at) => {
        const main = document.querySelector<HTMLElement>("[data-sheets-scroller]")
        if (main !== null) main.scrollTop = at * main.clientHeight
      }, step)
      await page.waitForTimeout(150)
      return [...taken, await shoot_()]
    },
    Promise.resolve([])
  )
  const shot = shots.length === 1 ? (shots[0] ?? Buffer.alloc(0)) : await stack(browser, shots)
  await page.close()
  return shot
}

const stack = async (browser: Browser, shots: ReadonlyArray<Buffer>): Promise<Buffer> => {
  const page = await browser.newPage({ viewport: { width: 400, height: 800 }, deviceScaleFactor: 1 })
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:#fff;display:grid;gap:6px;justify-content:start">${shots.map((png) => `<img src="data:image/png;base64,${png.toString("base64")}" style="display:block">`).join("")}</body></html>`
  )
  await page.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode())))
  const size = await page.evaluate(() => ({ width: document.body.scrollWidth, height: document.body.scrollHeight }))
  await page.setViewportSize({ width: Math.max(size.width, 100), height: 800 })
  const stacked = await page.screenshot({ fullPage: true })
  await page.close()
  return stacked
}

const dataUri = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`

const compose = async (browser: Browser, html: string, path: string) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 })
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:#e9e8ee;font:13px -apple-system,system-ui,sans-serif;color:#1d1d1f">${html}</body></html>`
  )
  await page.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode())))
  const size = await page.evaluate(() => ({ width: document.body.scrollWidth, height: document.body.scrollHeight }))
  await page.setViewportSize({ width: Math.max(size.width, 400), height: 800 })
  await page.screenshot({ path, fullPage: true })
  await page.close()
}

const column = (label: string, png: Buffer) =>
  `<figure style="margin:0;display:grid;gap:6px;align-content:start"><figcaption style="font-weight:600;color:#6b6b72">${label}</figcaption><img src="${dataUri(png)}" style="display:block;box-shadow:0 0 0 1px rgba(0,0,0,.08)"></figure>`

const componentHtml = (story: Entry, shots: ReadonlyArray<Buffer>) =>
  `<section style="padding:16px;display:grid;gap:10px"><h1 style="margin:0;font-size:18px">${story.title} / ${story.name}</h1><div style="display:flex;gap:16px;align-items:flex-start">${views.map((view, i) => column(view.label, shots[i] ?? Buffer.alloc(0))).join("")}</div></section>`

const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true })
const together = 6
const batches = Array.from({ length: Math.ceil(stories.length / together) }, (_, i) =>
  stories.slice(i * together, (i + 1) * together)
)
const sheetOf = async (story: Entry) => {
  const shots = await views.reduce<Promise<ReadonlyArray<Buffer>>>(
    async (done, view) => [...(await done), await shoot(browser, story, view)],
    Promise.resolve([])
  )
  shots.forEach((shot, i) => writeFileSync(join(out, "shots", `${story.id}--${views[i]?.key}.png`), shot))
  const name = story.id
  const html = componentHtml(story, shots)
  await compose(browser, html, join(out, `${name}.png`))
  return { id: story.id, name, html }
}
const sheets = await batches.reduce<Promise<ReadonlyArray<Awaited<ReturnType<typeof sheetOf>>>>>(
  async (done, batch) => [...(await done), ...(await Promise.all(batch.map(sheetOf)))],
  Promise.resolve([])
)
await compose(
  browser,
  sheets
    .filter((sheet) => sheet.name !== "overview")
    .map((sheet) => sheet.html)
    .join('<hr style="border:0;border-top:1px solid #ccc;margin:0">'),
  join(out, "kit.png")
)

const pad = (png: ReturnType<typeof decode>, width: number, height: number): Uint8Array => {
  const channels = png.channels
  return Uint8Array.from({ length: width * height * 4 }, (_, i) => {
    const x = Math.floor(i / 4) % width
    const y = Math.floor(i / 4 / width)
    const c = i % 4
    if (x >= png.width || y >= png.height) return c === 3 ? 255 : 255
    if (c === 3 && channels === 3) return 255
    return Number(png.data[(y * png.width + x) * channels + Math.min(c, channels - 1)])
  })
}

const viewDiff = (sheet: { readonly id: string }, view: (typeof views)[number]) => {
  const file = `${sheet.id}--${view.key}.png`
  const beforePath = join(earlier ?? "", "shots", file)
  if (!existsSync(beforePath)) return undefined
  const beforeBytes = readFileSync(beforePath)
  const afterBytes = readFileSync(join(out, "shots", file))
  const before = decode(beforeBytes)
  const after = decode(afterBytes)
  const width = Math.max(before.width, after.width)
  const height = Math.max(before.height, after.height)
  const diff = new Uint8Array(width * height * 4)
  const pixels = pixelmatch(pad(before, width, height), pad(after, width, height), diff, width, height, {
    threshold: 0.1
  })
  return pixels === 0
    ? undefined
    : {
        view,
        pixels,
        beforeBytes,
        afterBytes,
        diffBytes: Buffer.from(encode({ width, height, data: diff, channels: 4 }))
      }
}

const changed =
  earlier === undefined
    ? []
    : await Promise.all(
        sheets.map(async (sheet) => {
          const views_ = views.flatMap((view) => {
            const found = viewDiff(sheet, view)
            return found === undefined ? [] : [found]
          })
          if (views_.length === 0) return undefined
          mkdirSync(join(out, "compare"), { recursive: true })
          await compose(
            browser,
            views_
              .map(
                (found) =>
                  `<section style="padding:16px;display:grid;gap:10px"><h1 style="margin:0;font-size:18px">${sheet.name}, ${found.view.label}: ${found.pixels} pixels changed</h1><div style="display:flex;gap:16px;align-items:flex-start">${column("Before", found.beforeBytes)}${column("After", found.afterBytes)}${column("Difference", found.diffBytes)}</div></section>`
              )
              .join(""),
            join(out, "compare", `${sheet.name}.png`)
          )
          return `${sheet.name} (${views_.map((found) => `${found.view.key} ${found.pixels} px`).join(", ")})`
        })
      )
const missing =
  earlier === undefined
    ? []
    : sheets.filter((sheet) => !existsSync(join(earlier, `${sheet.name}.png`))).map((sheet) => sheet.name)
await browser.close()

console.log(`sheets: ${out}`)
console.log(`components: ${sheets.map((sheet) => sheet.name).join(", ")}`)
if (earlier !== undefined) {
  const list = changed.filter((name) => name !== undefined)
  console.log(list.length === 0 ? "no changes" : `changed: ${list.join(", ")} (see ${join(out, "compare")})`)
  if (missing.length > 0) console.log(`new since then: ${missing.join(", ")}`)
  console.log(`earlier: ${readdirSync(earlier).length} files in ${earlier}`)
}
