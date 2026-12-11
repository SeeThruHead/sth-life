import { Config, Effect, Layer, Option, Schema } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import type { HttpClientRequest } from "effect/http"
import { YnabClient } from "./YnabClient.ts"

type Files = {
  readonly plans: unknown
  readonly categories: unknown
  readonly accounts: unknown
  readonly month: unknown
  readonly months: unknown
  readonly scheduled: unknown
  readonly transactions: unknown
  readonly payees: unknown
  readonly byMonth: ReadonlyMap<string, unknown>
}

type Route = { readonly pattern: RegExp; readonly body: (match: ReadonlyArray<string>, sent: unknown) => unknown }

const at = (value: unknown, key: string): unknown =>
  typeof value === "object" && value !== null ? Reflect.get(value, key) : undefined

const entriesOf = (files: Files): ReadonlyArray<unknown> =>
  [at(at(files.scheduled, "data"), "scheduled_transactions")].flat()

const scheduledOne = (files: Files, id: string) =>
  Option.match(Option.fromNullishOr(entriesOf(files).find((entry) => at(entry, "id") === id)), {
    onNone: () => undefined,
    onSome: (found) => ({ data: { scheduled_transaction: found } })
  })

const echoed = (files: Files, sent: unknown, id: string) => ({
  data: { scheduled_transaction: { ...Object(entriesOf(files)[0]), ...Object(at(sent, "scheduled_transaction")), id } }
})

const reads = (files: Files): ReadonlyArray<Route> => [
  { pattern: /^\/plans$/, body: () => files.plans },
  { pattern: /^\/plans\/[^/]+\/categories$/, body: () => files.categories },
  { pattern: /^\/plans\/[^/]+\/accounts$/, body: () => files.accounts },
  { pattern: /^\/plans\/[^/]+\/months$/, body: () => files.months },
  { pattern: /^\/plans\/[^/]+\/months\/([^/]+)$/, body: (match) => files.byMonth.get(String(match[1])) ?? files.month },
  { pattern: /^\/plans\/[^/]+\/scheduled_transactions$/, body: () => files.scheduled },
  { pattern: /^\/plans\/[^/]+\/transactions$/, body: () => files.transactions },
  { pattern: /^\/plans\/[^/]+\/payees$/, body: () => files.payees },
  {
    pattern: /^\/plans\/[^/]+\/scheduled_transactions\/([^/]+)$/,
    body: (match) => scheduledOne(files, String(match[1]))
  }
]

const writes = (files: Files): ReadonlyArray<Route> => [
  { pattern: /^\/plans\/[^/]+\/scheduled_transactions$/, body: (_, sent) => echoed(files, sent, "fixture-scheduled") },
  {
    pattern: /^\/plans\/[^/]+\/scheduled_transactions\/([^/]+)$/,
    body: (match, sent) => echoed(files, sent, String(match[1]))
  },
  { pattern: /^\/plans\/[^/]+\/categories\/[^/]+$/, body: () => ({ data: {} }) },
  { pattern: /^\/plans\/[^/]+\/category_groups$/, body: () => ({ data: { category_group: { id: "fixture-group" } } }) },
  { pattern: /^\/plans\/[^/]+\/categories$/, body: () => ({ data: { category: { id: "fixture-category" } } }) },
  { pattern: /^\/plans\/[^/]+\/months\/[^/]+\/categories\/[^/]+$/, body: () => ({ data: {} }) }
]

const answer = (routes: ReadonlyArray<Route>, path: string, sent: unknown): Option.Option<unknown> =>
  Option.flatMap(
    Option.fromNullishOr(
      routes.flatMap((route) =>
        Option.toArray(Option.map(Option.fromNullishOr(route.pattern.exec(path)), (match) => ({ route, match })))
      )[0]
    ),
    ({ route, match }) => Option.fromNullishOr(route.body(Array.from(match), sent))
  )

const fromJson = Schema.decodeSync(Schema.fromJsonString(Schema.Unknown))

const sentBody = (request: HttpClientRequest.HttpClientRequest): unknown =>
  request.body._tag === "Uint8Array" ? fromJson(new TextDecoder().decode(request.body.body)) : undefined

const notFound = (path: string) => ({ error: { id: "404", name: "not_found", detail: `no fixture for ${path}` } })

const respond = (files: Files, request: HttpClientRequest.HttpClientRequest, url: URL) => {
  const path = url.pathname.replace(/^\/v1/, "")
  const found = answer(request.method === "GET" ? reads(files) : writes(files), path, sentBody(request))
  const deleted = request.method === "DELETE"
  const body = deleted ? { data: {} } : Option.getOrElse(found, () => notFound(path))

  return HttpClientResponse.fromWeb(
    request,
    Response.json(body, {
      status: deleted || Option.isSome(found) ? 200 : 404,
      headers: { "content-type": "application/json" }
    })
  )
}

const read = (folder: string, name: string): Promise<unknown> => Bun.file(`${folder}/${name}.json`).json()

const load = (folder: string) =>
  Effect.promise(async (): Promise<Files> => {
    const [plans, categories, accounts, month, months, scheduled, transactions, payees] = await Promise.all(
      [
        "plans",
        "categories",
        "accounts",
        "month-current",
        "months",
        "scheduled_transactions",
        "transactions",
        "payees"
      ].map((name) => read(folder, name))
    )

    const listed = [at(at(months, "data"), "months")].flat().map((entry) => String(at(entry, "month")))

    const found = await Promise.all(
      listed.map(async (key) => {
        const file = Bun.file(`${folder}/month-${key}.json`)

        return (await file.exists()) ? [[key, await file.json()] as const] : []
      })
    )

    return {
      plans,
      categories,
      accounts,
      month,
      months,
      scheduled,
      transactions,
      payees,
      byMonth: new Map(found.flat())
    }
  })

export const http = (folder: string): Layer.Layer<HttpClient.HttpClient> =>
  Layer.effect(
    HttpClient.HttpClient,
    Effect.map(load(folder), (files) => HttpClient.make((request, url) => Effect.succeed(respond(files, request, url))))
  )

export const readOnly = (folder: string): Layer.Layer<HttpClient.HttpClient, never, HttpClient.HttpClient> =>
  Layer.effect(
    HttpClient.HttpClient,
    Effect.gen(function* () {
      const real = yield* HttpClient.HttpClient
      const files = yield* load(folder)

      return HttpClient.make((request, url) =>
        request.method === "GET" ? real.execute(request) : Effect.succeed(respond(files, request, url))
      )
    })
  )

export const clientFromConfig: Layer.Layer<YnabClient, Config.ConfigError, HttpClient.HttpClient> = Layer.unwrap(
  Effect.map(Config.option(Config.String("YNAB_FIXTURES")), (folder) =>
    Option.match(folder, {
      onNone: () => YnabClient.layer,
      onSome: (path) => YnabClient.layer.pipe(Layer.provide(http(path)))
    })
  )
)
