import { Config, Effect, Layer, Option } from "effect"
import { YnabClient } from "./YnabClient.ts"
import { HttpClient, HttpClientResponse } from "effect/http"
import type { HttpClientRequest } from "effect/http"
import accounts from "../fixtures/accounts.json"
import categories from "../fixtures/categories.json"
import month from "../fixtures/month-current.json"
import plans from "../fixtures/plans.json"
import scheduled from "../fixtures/scheduled_transactions.json"

type Route = { readonly pattern: RegExp; readonly body: (match: ReadonlyArray<string>, sent: unknown) => unknown }

const scheduledOne = (id: string) =>
  Option.match(Option.fromNullishOr(scheduled.data.scheduled_transactions.find((entry) => entry.id === id)), {
    onNone: () => undefined,
    onSome: (found) => ({ data: { scheduled_transaction: found } })
  })

const echoed = (sent: unknown, id: string) => ({
  data: {
    scheduled_transaction: {
      ...scheduled.data.scheduled_transactions[0],
      ...(typeof sent === "object" && sent !== null ? Reflect.get(sent, "scheduled_transaction") : {}),
      id
    }
  }
})

const reads: ReadonlyArray<Route> = [
  { pattern: /^\/plans$/, body: () => plans },
  { pattern: /^\/plans\/[^/]+\/categories$/, body: () => categories },
  { pattern: /^\/plans\/[^/]+\/accounts$/, body: () => accounts },
  { pattern: /^\/plans\/[^/]+\/months\/[^/]+$/, body: () => month },
  { pattern: /^\/plans\/[^/]+\/scheduled_transactions$/, body: () => scheduled },
  { pattern: /^\/plans\/[^/]+\/scheduled_transactions\/([^/]+)$/, body: (match) => scheduledOne(String(match[1])) }
]

const writes: ReadonlyArray<Route> = [
  { pattern: /^\/plans\/[^/]+\/scheduled_transactions$/, body: (_, sent) => echoed(sent, "fixture-scheduled") },
  {
    pattern: /^\/plans\/[^/]+\/scheduled_transactions\/([^/]+)$/,
    body: (match, sent) => echoed(sent, String(match[1]))
  },
  { pattern: /^\/plans\/[^/]+\/categories\/[^/]+$/, body: () => ({ data: {} }) }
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

const sentBody = (request: HttpClientRequest.HttpClientRequest): unknown =>
  request.body._tag === "Uint8Array" ? JSON.parse(new TextDecoder().decode(request.body.body)) : undefined

const respond = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
  const path = url.pathname.replace(/^\/v1/, "")
  const found = answer(request.method === "GET" ? reads : writes, path, sentBody(request))
  const status = request.method === "DELETE" ? 200 : Option.isSome(found) ? 200 : 404
  const body = Option.getOrElse(found, () => ({
    error: { id: "404", name: "not_found", detail: `no fixture for ${path}` }
  }))

  return HttpClientResponse.fromWeb(
    request,
    new Response(JSON.stringify(request.method === "DELETE" ? { data: {} } : body), {
      status,
      headers: { "content-type": "application/json" }
    })
  )
}

export const http: Layer.Layer<HttpClient.HttpClient> = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request, url) => Effect.succeed(respond(request, url)))
)

export const clientFromConfig: Layer.Layer<YnabClient, Config.ConfigError, HttpClient.HttpClient> = Layer.unwrap(
  Effect.map(Config.Boolean("YNAB_FIXTURES").pipe(Config.withDefault(false)), (fixtures) =>
    fixtures ? YnabClient.layer.pipe(Layer.provide(http)) : YnabClient.layer
  )
)
