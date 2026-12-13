import { Option, Schema } from "effect"
import type { CrashConfig, CrashContext } from "foldkit/runtime"
import * as Build from "./api/Build.ts"
import { CrashScreen } from "./components/layout/CrashScreen.ts"
import { crashSpan, messageName, reloads } from "./CrashReport.ts"
import type { Crash } from "./CrashReport.ts"

const crashedAtKey = "sth-life:crashed-at"
const reloadingKey = "sth-life:crash-reloading"

const hex = (bytes: number): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("")

const nowMillis = (): number => performance.timeOrigin + performance.now()

const storedNumber = (key: string): Option.Option<number> =>
  Option.filter(
    Option.map(Option.fromNullishOr(sessionStorage.getItem(key)), (text) => Number(text)),
    (value) => Number.isFinite(value)
  )

const toJson = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown))

const send = (origin: string, serviceName: string, crash: Crash): void => {
  void fetch(`${origin}/otel/v1/traces`, {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: toJson(crashSpan(serviceName, crash))
  }).catch(() => undefined)
}

export const crashHandling = <Model, Message>(
  origin: string,
  serviceName: string,
  title: string
): CrashConfig<Model, Message> => ({
  report: (context: CrashContext<Model, Message>) => {
    const now = nowMillis()
    const reloading = reloads(now, storedNumber(crashedAtKey))
    send(origin, serviceName, {
      build: Build.current(),
      error: {
        name: context.error.name,
        message: context.error.message,
        stack: context.error.stack ?? ""
      },
      during: messageName(context.message),
      url: location.href,
      atMillis: now,
      traceId: hex(16),
      spanId: hex(8)
    })
    sessionStorage.setItem(crashedAtKey, String(now))
    sessionStorage.setItem(reloadingKey, reloading ? "yes" : "no")

    if (reloading) location.reload()
  },
  view: (_context, h) => ({
    title,
    body: CrashScreen(h, { reloading: sessionStorage.getItem(reloadingKey) !== "no" })
  })
})
