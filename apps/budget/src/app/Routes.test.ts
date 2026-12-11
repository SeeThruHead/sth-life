import { BunHttpPlatform, BunServices } from "@effect/platform-bun"
import type { Snapshots } from "@sth-life/framework/Snapshot.ts"
import { assert, describe, it } from "@effect/vitest"
import { Context, Effect, Layer, Option, Queue, Redacted, Ref, Schema, Stream } from "effect"
import type { Digest, SecureRandom } from "effect/crypto"
import { FetchHttpClient, HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import type { HttpClientRequest } from "effect/http"
import { RpcClient, RpcSerialization } from "effect/rpc"
import type { Rpc, RpcGroup } from "effect/rpc"
import { EventSequenceNumber } from "@livestore/common/schema"
import { Sync } from "@sth-life/framework/SyncProtocol.ts"
import { Traces } from "@sth-life/framework/Traces.ts"
import type { SqlClient } from "effect/sql"
import { atNow, credentials, signedIn, TestServices } from "../../test/support.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { Api } from "./Api.ts"
import { declaration } from "./Definition.ts"
import { StoreId, ownStore } from "@sth-life/kernel/Ids.ts"

const someoneElse = StoreId.make("01900000-0000-7000-8000-00000000e15e")

const sessionCookie = "budget_session"

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

const pocketId = {
  issuer: new URL("https://pocketid.test"),
  clientId: "budget",
  clientSecret: Redacted.make("client-secret"),
  redirectUri: new URL("https://budget.test/auth/oidc/callback")
}

type Forwarded = { readonly url: string; readonly contentType: string; readonly body: string }

class Collector extends Context.Service<Collector, Ref.Ref<ReadonlyArray<Forwarded>>>()("test/Collector") {}

const forwardedOf = (request: HttpClientRequest.HttpClientRequest, url: URL): Forwarded =>
  request.body._tag === "Uint8Array"
    ? { url: url.href, contentType: request.body.contentType, body: new TextDecoder().decode(request.body.body) }
    : { url: url.href, contentType: "", body: "" }

const collectorClient = Layer.effect(
  HttpClient.HttpClient,
  Effect.gen(function* () {
    const received = yield* Collector

    return HttpClient.make(
      Effect.fnUntraced(function* (request, url) {
        const forwarded = forwardedOf(request, url)
        yield* Ref.update(received, (all) => [...all, forwarded])
        const status = forwarded.body.includes("collector down") ? 503 : 200

        return HttpClientResponse.fromWeb(request, new Response(null, { status }))
      })
    )
  })
)

const serverWith = (options: { readonly oidc?: typeof pocketId; readonly collector?: URL } = {}) =>
  Effect.acquireRelease(
    Effect.gen(function* () {
      const context = yield* Effect.context<
        SqlClient.SqlClient | SecureRandom.SecureRandom | Digest.Digest | Collector | Snapshots
      >()

      return HttpRouter.toWebHandler(
        Life.routes(
          declaration,
          {
            cookie: { secure: true },
            clientRoot: Option.some("test/fixtures/client"),
            oidc: Option.fromNullishOr(options.oidc),
            collector: Option.fromNullishOr(options.collector)
          },
          Passwords.bun
        ).pipe(
          Layer.provide([BunServices.layer, BunHttpPlatform.layer, collectorClient]),
          Layer.provide(Layer.succeedContext(context))
        ),
        {
          disableLogger: true
        }
      )
    }),
    ({ dispose }) => Effect.promise(dispose)
  ).pipe(
    Effect.map(
      ({ handler }): Fetch =>
        (input, init) =>
          handler(new Request(new URL(input, "http://budget.test"), init))
    )
  )

const TestLayer = Layer.mergeAll(TestServices, Layer.effect(Collector, Ref.make<ReadonlyArray<Forwarded>>([]))).pipe(
  Layer.provideMerge(Traces.layer)
)

const server = serverWith()

const withHeader =
  (fetch: Fetch, name: string, value: string): Fetch =>
  (input, init) =>
    fetch(input, {
      ...init,
      headers: { ...Object.fromEntries(new Headers(init?.headers).entries()), [name]: value }
    })

const clientFor =
  <Rpcs extends Rpc.Any>(group: RpcGroup.RpcGroup<Rpcs>, path: string) =>
  (fetch: Fetch) =>
    RpcClient.make(group).pipe(
      Effect.provide(
        RpcClient.layerProtocolHttp({ url: `http://budget.test${path}` }).pipe(
          Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson])
        )
      ),
      Effect.provideService(
        FetchHttpClient.Fetch,
        Object.assign(
          (input: URL | RequestInfo, init?: RequestInit) =>
            fetch(input instanceof Request ? input.url : String(input), init),
          {
            preconnect: globalThis.fetch.preconnect
          }
        )
      )
    )

const rpcClient = clientFor(Api, "/rpc")

const syncClient = clientFor(Sync, "/sync")

const ToolList = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      tools: Schema.Array(
        Schema.Struct({
          name: Schema.String,
          annotations: Schema.optionalKey(Schema.Struct({ readOnlyHint: Schema.optionalKey(Schema.Boolean) }))
        })
      )
    })
  })
)

const ToolCall = Schema.fromJsonString(
  Schema.Struct({
    result: Schema.Struct({
      isError: Schema.optionalKey(Schema.Boolean),
      structuredContent: Schema.optionalKey(Schema.Unknown),
      content: Schema.optionalKey(Schema.Array(Schema.Struct({ text: Schema.optionalKey(Schema.String) })))
    })
  })
)

const initialize = {
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test", version: "1.0.0" }
  }
}

const idOf = Schema.decodeEffect(Schema.fromJsonString(Schema.Struct({ id: Schema.String })))

const idsOf = Schema.decodeEffect(Schema.fromJsonString(Schema.Array(Schema.Struct({ id: Schema.String }))))

const mcp = Effect.fnUntraced(function* (fetch: Fetch, token: string, message: object, session?: string) {
  const response = yield* Effect.promise(() =>
    fetch("/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
        ...(session === undefined ? {} : { "mcp-session-id": session })
      },
      body: JSON.stringify({ jsonrpc: "2.0", ...message })
    })
  )

  const text = yield* Effect.promise(() => response.text())

  const json =
    text
      .split("\n")
      .find((line) => line.startsWith("data: "))
      ?.slice("data: ".length) ?? text

  return {
    status: response.status,
    session: response.headers.get("mcp-session-id") ?? session,
    body: json
  }
})

const post = (fetch: Fetch, path: string, body: unknown, cookie?: string) =>
  Effect.promise(() =>
    fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie === undefined ? {} : { cookie }) },
      body: JSON.stringify(body)
    })
  )

const syncEvent = (seq: number, name: string) => ({
  name,
  args: {},
  seqNum: EventSequenceNumber.Global.make(seq),
  parentSeqNum: EventSequenceNumber.Global.make(seq - 1),
  clientId: "phone",
  sessionId: "session"
})

const sessionFrom = (response: Response) => {
  const header = response.headers.get("set-cookie") ?? ""

  return { header, cookie: header.split(";")[0] ?? "" }
}

describe("Routes", () => {
  it.effect("signs up, logs out and logs back in with a strict, http-only session cookie", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* server

      const signedUp = yield* post(fetch, "/auth/signup", credentials)
      const { header, cookie } = sessionFrom(signedUp)
      assert.strictEqual(signedUp.status, 204)
      assert.match(header, /HttpOnly/i)
      assert.match(header, /SameSite=Strict/i)
      assert.match(header, /Secure/i)

      const client = yield* rpcClient(withHeader(fetch, "cookie", cookie))
      const profile = yield* client.GetProfile({})
      assert.strictEqual(profile.profile.username, "shane")

      const loggedOut = yield* post(fetch, "/auth/logout", {}, cookie)
      assert.strictEqual(loggedOut.status, 204)
      assert.match(loggedOut.headers.get("set-cookie") ?? "", new RegExp(`${sessionCookie}=;`))
      assert.match(loggedOut.headers.get("set-cookie") ?? "", /Path=\/(;|$)/)
      const stale = yield* client.GetProfile({}).pipe(Effect.flip)
      assert.strictEqual(stale._tag, "Unauthenticated")

      const loggedIn = yield* post(fetch, "/auth/login", { username: "shane", password: "correct horse battery" })
      assert.strictEqual(loggedIn.status, 204)
      const again = yield* rpcClient(withHeader(fetch, "cookie", sessionFrom(loggedIn).cookie))
      assert.strictEqual((yield* again.GetProfile({})).profile.displayName, "Shane")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("explains sign up and log in failures", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* server
      yield* post(fetch, "/auth/signup", credentials)

      const taken = yield* post(fetch, "/auth/signup", credentials)
      const invalid = yield* post(fetch, "/auth/signup", { ...credentials, username: "No Spaces" })
      const wrong = yield* post(fetch, "/auth/login", { username: "shane", password: "wrong password" })
      const malformed = yield* post(fetch, "/auth/login", { username: "" })
      const anonymousLogout = yield* post(fetch, "/auth/logout", {})

      assert.strictEqual(taken.status, 409)
      const takenBody = yield* Effect.promise(() => taken.text())
      assert.include(takenBody, "already taken")
      assert.strictEqual(invalid.status, 400)
      assert.strictEqual(wrong.status, 401)
      assert.strictEqual(malformed.status, 401)
      const malformedBody = yield* Effect.promise(() => malformed.text())
      assert.include(malformedBody, "That username and password don't match")
      assert.strictEqual(anonymousLogout.status, 204)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("serves RPC to a signed-in session and rejects calls without one", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* server

      const client = yield* rpcClient(withHeader(fetch, "cookie", `${sessionCookie}=${session}`))

      const preferences = yield* client.UpdatePreferences({
        appearance: { look: "calm", palette: "moss", mode: "dark" }
      })

      const profile = yield* client.GetProfile({})

      assert.strictEqual(preferences.appearance.palette, "moss")
      assert.strictEqual(profile.profile.preferences.appearance.palette, "moss")

      const anonymous = yield* rpcClient(fetch)
      const error = yield* anonymous.GetProfile({}).pipe(Effect.flip)
      assert.strictEqual(error._tag, "Unauthenticated")

      const bearer = yield* identity.issueApiToken(actor.userId, ApiTokenName.make("script"))
      const scripted = yield* rpcClient(withHeader(fetch, "authorization", `Bearer ${bearer.secret}`))
      assert.strictEqual((yield* scripted.GetProfile({})).profile.displayName, "Shane")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("syncs a signed-in phone's own store over /sync, and nobody else's", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* server
      const phone = yield* syncClient(withHeader(fetch, "cookie", `${sessionCookie}=${session}`))
      const stranger = yield* syncClient(fetch)

      const event = {
        name: "v1.Test",
        args: {},
        seqNum: EventSequenceNumber.Global.make(1),
        parentSeqNum: EventSequenceNumber.Global.make(0),
        clientId: "phone",
        sessionId: "session"
      }

      const pushed = yield* phone.Push({ storeId: ownStore(actor.userId), batch: [event] })
      const pulled = yield* Stream.runCollect(phone.Pull({ storeId: ownStore(actor.userId), after: 0, live: false }))

      const live = yield* Stream.runCollect(
        phone.Pull({ storeId: ownStore(actor.userId), after: 0, live: true }).pipe(Stream.take(1))
      )

      const elsewhere = yield* phone.Push({ storeId: someoneElse, batch: [event] }).pipe(Effect.flip)

      const peeking = yield* Stream.runCollect(phone.Pull({ storeId: someoneElse, after: 0, live: false })).pipe(
        Effect.flip
      )

      const anonymous = yield* stranger.Push({ storeId: ownStore(actor.userId), batch: [event] }).pipe(Effect.flip)

      assert.strictEqual(pushed.head, 1)
      assert.deepStrictEqual(
        live.flatMap((page) => page.batch.map((entry) => entry.seqNum)),
        [1]
      )
      assert.deepStrictEqual(
        pulled.flatMap((page) => page.batch.map((entry) => entry.seqNum)),
        [1]
      )
      assert.strictEqual(elsewhere._tag === "SyncRejected" ? elsewhere.reason : elsewhere._tag, "WrongStore")
      assert.strictEqual(peeking._tag === "SyncRejected" ? peeking.reason : peeking._tag, "WrongStore")
      assert.strictEqual(anonymous._tag, "Unauthenticated")
    }).pipe(Effect.scoped, Effect.provide(TestLayer))
  )

  it.effect("a live pull receives what is pushed after it began, and each push's span names the events it stored", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const traces = yield* Traces
      const session = yield* identity.issueSession(actor.userId)
      const app = yield* server
      const phone = yield* syncClient(withHeader(app, "cookie", `${sessionCookie}=${session}`))

      yield* phone.Push({
        storeId: ownStore(actor.userId),
        batch: [syncEvent(1, "v1.First"), syncEvent(2, "v1.Second")]
      })
      const attributes = yield* traces.attributesOf("Sync.Push")
      assert.deepInclude(attributes, { events: "v1.First,v1.Second" })

      const pages = yield* Queue.unbounded<{ readonly batch: ReadonlyArray<{ readonly name: string }> }>()
      yield* Effect.forkChild(
        Stream.runForEach(phone.Pull({ storeId: ownStore(actor.userId), after: 2, live: true }), (page) =>
          Queue.offer(pages, page)
        )
      )
      yield* Queue.take(pages)
      yield* phone.Push({ storeId: ownStore(actor.userId), batch: [syncEvent(3, "v1.Third")] })
      const delivered = yield* Queue.take(pages).pipe(Effect.repeat({ until: (page) => page.batch.length > 0 }))

      assert.deepStrictEqual(
        delivered.batch.map((entry) => entry.name),
        ["v1.Third"]
      )
    }).pipe(Effect.scoped, Effect.provide(TestLayer))
  )

  it.effect("serves MCP tools to a bearer token and returns 401 without one", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const { secret: token } = yield* identity.issueApiToken(actor.userId, ApiTokenName.make("claude-code"))
      const fetch = yield* server

      const rejected = yield* mcp(fetch, "not-a-token", initialize)
      assert.strictEqual(rejected.status, 401)

      const anonymous = yield* Effect.promise(() =>
        fetch("/mcp", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(initialize)
        })
      )

      assert.strictEqual(anonymous.status, 401)

      const opened = yield* mcp(fetch, token, initialize)
      assert.strictEqual(opened.status, 200)
      assert.include(opened.body, '"serverInfo":{"name":"budget","version":"0.1.0"')
      yield* mcp(fetch, token, { method: "notifications/initialized" }, opened.session ?? undefined)

      const listed = yield* Schema.decodeEffect(ToolList)(
        (yield* mcp(fetch, token, { id: 2, method: "tools/list" }, opened.session ?? undefined)).body
      )

      const names = listed.result.tools.map((tool) => tool.name)
      assert.include(names, "GetProfile")
      assert.include(names, "UpdatePreferences")
      assert.notInclude(names, "CreateApiToken")
      assert.isTrue(listed.result.tools.find((tool) => tool.name === "GetProfile")?.annotations?.readOnlyHint === true)

      const updated = yield* Schema.decodeEffect(ToolCall)(
        (yield* mcp(
          fetch,
          token,
          {
            id: 3,
            method: "tools/call",
            params: {
              name: "UpdatePreferences",
              arguments: { appearance: { look: "crisp", palette: "ember", mode: "light" } }
            }
          },
          opened.session ?? undefined
        )).body
      )

      assert.notStrictEqual(updated.result.isError, true)
      assert.include(JSON.stringify(updated.result.structuredContent), '"palette":"ember"')
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("an agent sets up a budget and assigns money over MCP, and reads the setup back", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const { secret: token } = yield* identity.issueApiToken(actor.userId, ApiTokenName.make("claude-code"))
      const fetch = yield* server
      const opened = yield* mcp(fetch, token, initialize)
      const session = opened.session ?? undefined
      yield* mcp(fetch, token, { method: "notifications/initialized" }, session)

      const call = Effect.fnUntraced(function* (id: number, name: string, args: object) {
        const reply = yield* Schema.decodeEffect(ToolCall)(
          (yield* mcp(fetch, token, { id, method: "tools/call", params: { name, arguments: args } }, session)).body
        )

        assert.notStrictEqual(reply.result.isError, true, name)

        return reply.result.structuredContent === undefined
          ? (reply.result.content?.[0]?.text ?? "")
          : JSON.stringify(reply.result.structuredContent)
      })

      const blank = yield* mcp(
        fetch,
        token,
        { id: 9, method: "tools/call", params: { name: "CreateBudget", arguments: { name: "   " } } },
        session
      )

      assert.include(blank.body, "Name the budget")
      yield* call(10, "CreateBudget", { name: "Home", firstMonth: "2026-10" })
      const group = yield* call(11, "AddGroup", { name: "Bills" })
      const groupId = (yield* idOf(group)).id
      const category = yield* call(12, "AddCategory", { groupId, name: "  Rent  " })
      const categoryId = (yield* idOf(category)).id
      yield* call(13, "AssignMoney", { categoryId, month: "2026-10", amount: 1800000 })
      const budget = yield* call(14, "GetBudget", {})

      assert.include(budget, '"name":"Home","currency":"CAD","firstMonth":"2026-10"')
      assert.include(budget, `"categories":[{"id":"${categoryId}","name":"Rent","hidden":false}]`)

      const chequingOpened = yield* call(15, "OpenAccount", { name: "Chequing", kind: "checking", onBudget: true })
      const accountId = (yield* idOf(chequingOpened)).id
      const payeeAdded = yield* call(16, "AddPayee", { name: "  Landlord " })
      const payeeId = (yield* idOf(payeeAdded)).id
      yield* call(17, "RecordTransaction", {
        accountId,
        date: "2026-10-01",
        amount: -1850000,
        payeeId,
        placement: {
          _tag: "Split",
          lines: [
            { to: { _tag: "Category", categoryId }, amount: -1800000, memo: "" },
            { to: { _tag: "ReadyToAssign" }, amount: -50000, memo: "late fee" }
          ]
        }
      })

      const badDate = yield* mcp(
        fetch,
        token,
        {
          id: 20,
          method: "tools/call",
          params: {
            name: "RecordTransaction",
            arguments: { accountId, date: "2026-10-32", amount: -1000, placement: { _tag: "None" } }
          }
        },
        session
      )

      assert.include(badDate.body, "Use a real date")
      const listed = yield* call(18, "ListTransactions", { accountId })
      const payees = yield* call(19, "ListPayees", { search: "land" })
      const savingsOpened = yield* call(21, "OpenAccount", { name: "Savings", kind: "savings", onBudget: true })
      const savingsId = (yield* idOf(savingsOpened)).id

      const moved = yield* call(22, "RecordTransfer", {
        from: accountId,
        to: savingsId,
        date: "2026-10-02",
        amount: 250000
      })

      const listedTransactions = yield* call(23, "ListTransactions", { accountId })
      const rent = (yield* idsOf(listedTransactions))[0]?.id ?? ""
      const renamed = yield* call(24, "EditTransaction", { transactionId: rent, memo: "October rent" })

      assert.include(moved, '"out":"')
      assert.include(renamed, '"memo":"October rent"')

      assert.include(listed, `"payeeId":"${payeeId}","amount":-1850000`)
      assert.include(listed, '"memo":"late fee"')
      assert.include(payees, '"name":"Landlord"')
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("serves the client for any page and reports health", () =>
    Effect.gen(function* () {
      const fetch = yield* server

      const index = yield* Effect.promise(() => fetch("/budget", { headers: { accept: "text/html" } }))
      const health = yield* Effect.promise(() => fetch("/healthz"))

      const asset = yield* Effect.promise(() => fetch("/assets/app-3f9a.js"))

      assert.strictEqual(index.status, 200)
      assert.strictEqual(index.headers.get("cache-control"), "no-cache")
      assert.strictEqual(asset.status, 200)
      assert.strictEqual(asset.headers.get("cache-control"), "public, max-age=31536000, immutable")
      const assetBody = yield* Effect.promise(() => asset.text())
      assert.include(assetBody, "built")
      const indexBody = yield* Effect.promise(() => index.text())
      assert.include(indexBody, "<title>budget</title>")
      const healthBody = yield* Effect.promise(() => health.text())
      assert.strictEqual(healthBody, "ok")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("with Pocket ID configured, password sign up and log in are refused", () =>
    Effect.gen(function* () {
      yield* atNow
      const fetch = yield* serverWith({ oidc: pocketId })

      const signUp = yield* post(fetch, "/auth/signup", credentials)
      const logIn = yield* post(fetch, "/auth/login", { username: "shane", password: "correct horse battery" })

      assert.strictEqual(signUp.status, 403)
      assert.strictEqual(logIn.status, 403)
      const logInBody = yield* Effect.promise(() => logIn.text())
      assert.include(logInBody, "Pocket ID")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("forwards a signed-in browser's trace upload to the collector, and quietly drops a stranger's", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* serverWith({ collector: new URL("http://alloy:4318") })

      const upload = (body: string, headers: Record<string, string>) =>
        Effect.promise(() =>
          fetch("/otel/v1/traces", {
            method: "POST",
            headers: { "content-type": "application/json", ...headers },
            body
          })
        )

      const stranger = yield* upload('{"resourceSpans":[]}', {})
      const signedInUpload = yield* upload('{"resourceSpans":["tap"]}', { cookie: `${sessionCookie}=${session}` })

      const collectorDown = yield* upload('{"resourceSpans":["collector down"]}', {
        cookie: `${sessionCookie}=${session}`
      })

      assert.strictEqual(stranger.status, 204)
      assert.strictEqual(signedInUpload.status, 202)
      assert.strictEqual(collectorDown.status, 502)
      const collected = yield* Collector
      assert.deepStrictEqual((yield* Ref.get(collected))[0], {
        url: "http://alloy:4318/v1/traces",
        contentType: "application/json",
        body: '{"resourceSpans":["tap"]}'
      })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("accepts and drops trace uploads when no collector is configured", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const identity = yield* Identity
      const session = yield* identity.issueSession(actor.userId)
      const fetch = yield* server

      const response = yield* Effect.promise(() =>
        fetch("/otel/v1/traces", { method: "POST", headers: { cookie: `${sessionCookie}=${session}` }, body: "{}" })
      )

      assert.strictEqual(response.status, 204)
      const collected = yield* Collector
      const got = yield* Ref.get(collected)
      assert.deepStrictEqual(got, [])
    }).pipe(Effect.provide(TestLayer))
  )
})
