import { Option } from "effect"
import type { BuildId } from "./BuildId.ts"

export type Crash = {
  readonly build: BuildId
  readonly error: { readonly name: string; readonly message: string; readonly stack: string }
  readonly during: string | null
  readonly url: string
  readonly atMillis: number
  readonly traceId: string
  readonly spanId: string
}

type Attribute = { readonly key: string; readonly value: { readonly stringValue: string } }

const attribute = (key: string, value: string): Attribute => ({ key, value: { stringValue: value } })

export const crashSpan = (serviceName: string, crash: Crash) => {
  const nanos = `${String(Math.round(crash.atMillis))}000000`

  return {
    resourceSpans: [
      {
        resource: {
          attributes: [
            attribute("service.name", serviceName),
            attribute("service.version", crash.build.commit),
            attribute("app.build.entry", crash.build.entry)
          ]
        },
        scopeSpans: [
          {
            scope: { name: "foldkit" },
            spans: [
              {
                traceId: crash.traceId,
                spanId: crash.spanId,
                name: "Crash",
                kind: 1,
                startTimeUnixNano: nanos,
                endTimeUnixNano: nanos,
                status: { code: 2, message: crash.error.message },
                attributes: [
                  attribute("crash.message", crash.during ?? "first render"),
                  attribute("url.full", crash.url),
                  attribute("exception.type", crash.error.name),
                  attribute("exception.message", crash.error.message)
                ],
                events: [
                  {
                    timeUnixNano: nanos,
                    name: "exception",
                    attributes: [
                      attribute("exception.type", crash.error.name),
                      attribute("exception.message", crash.error.message),
                      attribute("exception.stacktrace", crash.error.stack)
                    ]
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}

export const quietWindowMillis = 30_000

export const reloads = (now: number, previous: Option.Option<number>): boolean =>
  Option.match(previous, { onNone: () => true, onSome: (at) => now - at > quietWindowMillis })

export const messageName = (message: Option.Option<unknown>): string | null =>
  Option.match(message, {
    onNone: () => null,
    onSome: (value) =>
      typeof value === "object" && value !== null && "_tag" in value ? String(value._tag) : "unknown message"
  })
