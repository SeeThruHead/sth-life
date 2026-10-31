import { BunRuntime } from "@effect/platform-bun"
import { Console, Effect, Layer, Schedule, Schema } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import { Api } from "budget/app/Api.ts"
import { YnabTokenInput } from "budget/domains/ynab/Plan.ts"
import { Month } from "budget/kernel/Month.ts"

const origin = process.argv[2] ?? "http://localhost:3303"

const person = {
  username: process.env["SANDBOX_USER"] ?? "shane",
  password: process.env["SANDBOX_PASSWORD"] ?? "sandbox",
  displayName: "Shane"
}

const up = HttpClient.get(`${origin}/healthz`).pipe(
  Effect.flatMap(HttpClientResponse.filterStatusOk),
  Effect.retry({ schedule: Schedule.spaced("1 second"), times: 180 })
)

const cookieOf = (response: HttpClientResponse.HttpClientResponse): string =>
  String(response.headers["set-cookie"] ?? "").split(";")[0] ?? ""

const signIn = (path: string, body: object) =>
  HttpClientRequest.post(`${origin}${path}`).pipe(HttpClientRequest.bodyJsonUnsafe(body), HttpClient.execute)

const session = Effect.gen(function* () {
  const signedUp = yield* signIn("/auth/signup", person)
  if (signedUp.status < 300) return { cookie: cookieOf(signedUp), fresh: true }
  const loggedIn = yield* signIn("/auth/login", { username: person.username, password: person.password })

  return { cookie: cookieOf(loggedIn), fresh: false }
})

const rpcAs = (cookie: string) =>
  RpcClient.make(Api).pipe(
    Effect.provide(
      RpcClient.layerProtocolHttp({
        url: `${origin}/rpc`,
        transformClient: HttpClient.mapRequest(HttpClientRequest.setHeader("cookie", cookie))
      }).pipe(Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]))
    )
  )

const seed = Effect.gen(function* () {
  yield* up
  const { cookie, fresh } = yield* session
  if (!fresh) return yield* Console.log("sandbox: the sandbox person exists already; nothing seeded")
  const api = yield* rpcAs(cookie)
  yield* api.ConnectYnab({ token: Schema.decodeSync(YnabTokenInput)("fake-token") })
  yield* api.StartYnabCopy({ start: Month.make(process.env["SANDBOX_START"] ?? "2026-09") })
  yield* Console.log(`sandbox: seeded the plan; log in as ${person.username} / ${person.password}`)
}).pipe(Effect.scoped, Effect.provide(FetchHttpClient.layer))

BunRuntime.runMain(seed)
