import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option } from "effect"
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { Infrastructure, asActor, atNow, signedIn } from "../../../test/support.ts"
import { declaration } from "../../app/Definition.ts"
import { PayeeId } from "../../kernel/Ids.ts"
import { BudgetName } from "../../domains/configuration/Budget.ts"
import { Domain, Emoji } from "../../domains/transactions/QuickEntry.ts"
import { Payee } from "../../domains/transactions/Transaction.ts"
import * as Configuration from "../configuration/handlers.ts"
import * as Transactions from "./handlers.ts"
import { budgetView } from "./overview.ts"

const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])

type Site = Readonly<Record<string, { readonly status: number; readonly type: string; readonly body: BodyInit }>>

const sites: Site = {
  "https://loblaws.ca/": {
    status: 200,
    type: "text/html",
    body: '<html><head><link rel="apple-touch-icon" href="/touch.png"></head></html>'
  },
  "https://loblaws.ca/touch.png": { status: 200, type: "image/png", body: png },
  "https://plain.ca/": { status: 200, type: "text/html", body: "<html></html>" },
  "https://plain.ca/apple-touch-icon.png": { status: 200, type: "", body: png },
  "https://plain.ca/favicon.ico": { status: 200, type: "text/html", body: "not an image" },
  "https://www.plain.ca/apple-touch-icon.png": { status: 404, type: "text/html", body: "missing" },
  "https://www.plain.ca/favicon.ico": { status: 404, type: "text/html", body: "missing" },
  "https://shop.ca/": { status: 403, type: "text/html", body: "go away" },
  "https://www.shop.ca/": { status: 200, type: "text/html", body: "<html></html>" },
  "https://shop.ca/apple-touch-icon.png": { status: 403, type: "text/html", body: "go away" },
  "https://shop.ca/favicon.ico": { status: 403, type: "text/html", body: "go away" },
  "https://www.shop.ca/apple-touch-icon.png": { status: 200, type: "image/png", body: png }
}

const Web = Layer.succeed(HttpClient.HttpClient)(
  HttpClient.make((request) => {
    const page = sites[request.url]

    if (page === undefined) return Effect.die(`no such site in the test: ${request.url}`)

    return Effect.succeed(
      HttpClientResponse.fromWeb(
        request,
        new Response(page.body, { status: page.status, headers: page.type === "" ? {} : { "content-type": page.type } })
      )
    )
  })
)

const Down = Layer.succeed(HttpClient.HttpClient)(
  HttpClient.make((request) =>
    Effect.fail(
      new HttpClientError.HttpClientError({
        reason: new HttpClientError.TransportError({ request, description: "offline" })
      })
    )
  )
)

const servicesOn = (web: Layer.Layer<HttpClient.HttpClient>) =>
  Life.services(declaration, Passwords.bun).pipe(Layer.provide(web), Layer.provideMerge(Infrastructure))

const deliverAll = Effect.flatMap(Outbox, (outbox) => outbox.deliverDue)

const started = Effect.gen(function* () {
  yield* atNow
  const user = yield* signedIn
  const run = asActor(user)
  yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
  const loblaws = yield* Transactions.addPayee.run({ name: Payee.make("Loblaws") }).pipe(run)
  const bakery = yield* Transactions.addPayee.run({ name: Payee.make("Corner Bakery") }).pipe(run)

  return { run, loblaws, bakery }
})

const view = (run: ReturnType<typeof asActor>) => budgetView(Option.none()).pipe(run, Effect.map(Option.getOrThrow))

describe("the quick entry grid's payees", () => {
  it.effect("are pinned in order, moved, unpinned and given an emoji or a website, and the budget shows it", () =>
    Effect.gen(function* () {
      const { run, loblaws, bakery } = yield* started
      yield* Transactions.pinPayee.run({ payeeId: bakery.id }).pipe(run)
      yield* Transactions.pinPayee.run({ payeeId: loblaws.id }).pipe(run)
      yield* Transactions.pinPayee.run({ payeeId: bakery.id, position: 9 }).pipe(run)
      yield* Transactions.setPayeeIcon
        .run({ payeeId: bakery.id, icon: { _tag: "Emoji", emoji: Emoji.make("🥐") } })
        .pipe(run)
      yield* Transactions.setPayeeIcon
        .run({ payeeId: loblaws.id, icon: { _tag: "Site", domain: Domain.make("loblaws.ca") } })
        .pipe(run)
      const pinned = yield* view(run)
      yield* Transactions.unpinPayee.run({ payeeId: loblaws.id }).pipe(run)
      yield* Transactions.setPayeeIcon.run({ payeeId: loblaws.id, icon: null }).pipe(run)
      const after = yield* view(run)

      assert.deepStrictEqual(
        pinned.payees.map((payee) => [String(payee.name), payee.pinned, payee.icon?._tag ?? null]),
        [
          ["Corner Bakery", 9, "Emoji"],
          ["Loblaws", 2, "Site"]
        ]
      )
      assert.deepStrictEqual(
        after.payees.map((payee) => [String(payee.name), payee.pinned, JSON.stringify(payee.icon)]),
        [
          ["Corner Bakery", 9, '{"_tag":"Emoji","emoji":"🥐"}'],
          ["Loblaws", null, "null"]
        ]
      )
    }).pipe(Effect.provide(servicesOn(Web)))
  )

  it.effect("refuse a payee that doesn't exist", () =>
    Effect.gen(function* () {
      const { run } = yield* started
      const missing = PayeeId.make("01900000-0000-7000-8000-0000000000ff")

      const refused = yield* Effect.all([
        Transactions.pinPayee.run({ payeeId: missing }).pipe(run, Effect.flip),
        Transactions.unpinPayee.run({ payeeId: missing }).pipe(run, Effect.flip),
        Transactions.setPayeeIcon.run({ payeeId: missing, icon: null }).pipe(run, Effect.flip)
      ])

      assert.deepStrictEqual(
        refused.map((error) => error._tag),
        ["PayeeNotFound", "PayeeNotFound", "PayeeNotFound"]
      )
    }).pipe(Effect.provide(servicesOn(Web)))
  )
})

describe("a website's icon", () => {
  it.effect("is fetched once in the background from the site itself and kept for every payee that uses it", () =>
    Effect.gen(function* () {
      const { run } = yield* started
      const loblaws = Domain.make("loblaws.ca")
      yield* Transactions.fetchSiteIcons
        .run({ domains: [loblaws, loblaws, Domain.make("plain.ca"), Domain.make("shop.ca")] })
        .pipe(run)
      const waiting = yield* view(run)
      yield* deliverAll
      const fetched = yield* view(run)
      yield* Transactions.fetchSiteIcons.run({ domains: [loblaws] }).pipe(run)
      const again = yield* deliverAll

      assert.deepStrictEqual(waiting.siteIcons, [])
      assert.deepStrictEqual(
        fetched.siteIcons.map((icon) => [String(icon.domain), String(icon.image)]),
        [
          ["loblaws.ca", "data:image/png;base64,iVBORw0KGgo="],
          ["shop.ca", "data:image/png;base64,iVBORw0KGgo="]
        ]
      )
      assert.strictEqual(again, 0)
    }).pipe(Effect.provide(servicesOn(Web)))
  )

  it.effect("is tried again later when the site can't be reached", () =>
    Effect.gen(function* () {
      const { run } = yield* started
      yield* Transactions.fetchSiteIcons.run({ domains: [Domain.make("loblaws.ca")] }).pipe(run)
      yield* deliverAll
      const fetched = yield* view(run)

      assert.deepStrictEqual(fetched.siteIcons, [])
    }).pipe(Effect.provide(servicesOn(Down)))
  )
})
