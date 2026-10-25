type Result = { readonly port: string; readonly what: string; readonly ok: boolean; readonly detail: string }

const ports = (Bun.env["PORTS"] ?? "").split(" ").filter((port) => port !== "")

const at = (port: string, path: string) => `http://127.0.0.1:${port}${path}`

const up = async (port: string, tries: number): Promise<boolean> => {
  const ok = await fetch(at(port, "/healthz")).then(
    (response) => response.ok,
    () => false
  )
  if (ok) return true
  if (tries === 0) return false
  await Bun.sleep(500)
  return up(port, tries - 1)
}

const linked = (html: string): ReadonlyArray<string> =>
  Array.from(new Set(Array.from(html.matchAll(/(?:src|href)="(\/[^"]+)"/g), (match) => match[1] ?? ""))).filter(
    (path) => path !== "" && path !== "/"
  )

const served = (path: string, type: string, size: number, status: number): boolean => {
  if (status !== 200) return false
  if (size === 0) return false
  if (path.endsWith(".html")) return true

  return !type.includes("text/html")
}

const asset = async (port: string, path: string): Promise<Result> => {
  const response = await fetch(at(port, path))
  const body = await response.arrayBuffer()
  const type = response.headers.get("content-type") ?? ""

  return {
    port,
    what: `GET ${path}`,
    ok: served(path, type, body.byteLength, response.status),
    detail: `${response.status} ${type} ${body.byteLength} bytes`
  }
}

const page = async (port: string): Promise<ReadonlyArray<Result>> => {
  const response = await fetch(at(port, "/"))
  const html = await response.text()
  const paths = linked(html)
  const main = {
    port,
    what: "GET /",
    ok: response.ok && html.includes("<script") && paths.length > 0,
    detail: `${response.status} ${html.length} bytes, ${paths.length} linked files`
  }

  return [main, ...(await Promise.all(paths.map((path) => asset(port, path))))]
}

const user = { username: "smoke", password: "smoke check password", displayName: "Smoke" }

const profile = async (port: string): Promise<Result> => {
  const signUp = await fetch(at(port, "/auth/signup"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(user)
  })
  const cookie = (signUp.headers.get("set-cookie") ?? "").split(";")[0] ?? ""
  const rpc = await fetch(at(port, "/rpc"), {
    method: "POST",
    headers: { "content-type": "application/ndjson", cookie },
    body: `${JSON.stringify({ _tag: "Request", id: "1", tag: "GetProfile", payload: {}, headers: [] })}\n`
  })
  const answer = await rpc.text()

  return {
    port,
    what: "sign up, then GetProfile",
    ok: signUp.ok && rpc.ok && answer.includes('"Success"') && answer.includes(`"${user.username}"`),
    detail: `signup ${signUp.status}, rpc ${rpc.status} ${answer.slice(0, 160)}`
  }
}

const app = async (port: string): Promise<ReadonlyArray<Result>> => {
  if (!(await up(port, 60))) return [{ port, what: "GET /healthz", ok: false, detail: "never answered" }]

  return [...(await page(port)), await profile(port)]
}

const results = (await Promise.all(ports.map(app))).flat()

results.forEach((result) =>
  console.log(`${result.ok ? "ok  " : "FAIL"} :${result.port} ${result.what} (${result.detail})`)
)

process.exit(ports.length > 0 && results.every((result) => result.ok) ? 0 : 1)
