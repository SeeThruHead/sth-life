import { mkdirSync, rmSync } from "node:fs"
import { argv, cwd, env, exit, stderr, stdout } from "node:process"
import { chromium } from "playwright"

const [apiPort = "3290", vitePort = "5190", started = ""] = argv.slice(2)
const app = cwd()
const data = `${app}/.data-smoke`
const api = `http://127.0.0.1:${apiPort}`
const client = `http://localhost:${vitePort}/`

rmSync(data, { recursive: true, force: true })
mkdirSync(data, { recursive: true })

const quiet = { stdout: "ignore", stderr: "ignore" } as const
const server = Bun.spawn(["bun", "src/app/server.ts"], {
  cwd: app,
  env: { ...env, DATA_DIR: data, PORT: apiPort },
  ...quiet
})
const vite = Bun.spawn(["bun", "run", "dev:client"], {
  cwd: app,
  env: { ...env, DEV_PORT: vitePort, DEV_SERVER: api },
  ...quiet
})

const answers = (url: string): Promise<boolean> =>
  fetch(url).then(
    (response) => response.ok,
    () => false
  )

const ready = async (url: string, tries: number): Promise<boolean> => {
  if (await answers(url)) return true
  if (tries === 0) return false
  await Bun.sleep(500)

  return ready(url, tries - 1)
}

const signsUpWithoutCrashing = async (): Promise<string> => {
  const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true, headless: true })
  const page = await browser.newPage()
  const crashed = new Promise<string>((resolve) => {
    page.on("console", (message) => {
      if (message.type() === "error") stderr.write(`browser: ${message.text().slice(0, 600)}\n`)
      if (message.text().includes("Application crash")) resolve(`the app crashed: ${message.text().slice(0, 400)}`)
    })
    page.on("pageerror", (error) => resolve(`the page threw: ${error.message}`))
  })
  const signedIn = (async () => {
    await page.goto(client)
    await page.getByText("Sign up", { exact: true }).click({ timeout: 60_000 })
    await page.getByLabel("Your name").fill("Smoke")
    await page.getByLabel("Username").fill("smoke")
    await page.getByLabel("Password").fill("correct horse battery staple")
    await page.getByRole("button", { name: "Continue" }).click()
    await page.getByText(started, { exact: true }).first().waitFor({ timeout: 30_000 })

    return ""
  })()
  const outcome = await Promise.race([
    crashed,
    signedIn.catch((error: unknown) => `signing up failed: ${String(error)}`)
  ])
  if (outcome !== "") await page.screenshot({ path: `${app}/test-results/dev-smoke.png` })
  await browser.close()

  return outcome
}

const run = async (): Promise<string> => {
  if (!(await ready(`${api}/healthz`, 120))) return "the API server never answered"
  if (!(await ready(client, 120))) return "the Vite dev server never answered"

  return signsUpWithoutCrashing()
}

const failure = await run().finally(() => {
  server.kill()
  vite.kill()
})

rmSync(data, { recursive: true, force: true })
stdout.write(failure === "" ? "a new person signed up and their store started on the dev server\n" : `${failure}\n`)
exit(failure === "" ? 0 : 1)
