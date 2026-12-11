import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer, Option, Ref } from "effect"
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http"
import type { HttpClientRequest } from "effect/http"
import { YnabClient } from "./YnabClient.ts"

const plan = "817418ef-ed00-49b8-8be9-8bb18c183468"

const bodies: { readonly [path: string]: unknown } = {
  "/v1/plans": { data: { plans: [{ id: plan, name: "PAYEE", last_modified_on: "2026-10-24T04:04:11Z" }] } },
  [`/v1/plans/${plan}/categories`]: {
    data: {
      category_groups: [
        {
          id: "g1",
          name: "Monthly Bills",
          hidden: false,
          deleted: false,
          categories: [
            {
              id: "c1",
              category_group_id: "g1",
              name: "🏠 Housing",
              hidden: false,
              deleted: false,
              budgeted: 750720,
              balance: 750720,
              goal_type: "NEED",
              goal_target: 1149140,
              goal_cadence: 1,
              goal_cadence_frequency: 1,
              goal_day: null,
              goal_target_month: null
            }
          ]
        }
      ]
    }
  },
  [`/v1/plans/${plan}/accounts`]: {
    data: {
      accounts: [
        {
          id: "a1",
          name: "BANK CHEQUING",
          type: "checking",
          on_budget: true,
          closed: false,
          deleted: false,
          balance: 2827430
        }
      ]
    }
  },
  [`/v1/plans/${plan}/months/current`]: { data: { month: { month: "2026-10-01", to_be_budgeted: 5260 } } },
  [`/v1/plans/${plan}/months/2026-10-01`]: {
    data: {
      month: {
        month: "2026-10-01",
        to_be_budgeted: 5260,
        categories: [
          { id: "c9", name: "Savings 2026", budgeted: 5000000, activity: -5000000, balance: 0, deleted: false }
        ]
      }
    }
  },
  [`/v1/plans/${plan}/months`]: {
    data: {
      months: [
        { month: "2026-10-01", budgeted: 21286470, to_be_budgeted: 293680, deleted: false },
        { month: "2026-11-01", budgeted: 4605190, to_be_budgeted: 0, deleted: false }
      ]
    }
  },
  [`/v1/plans/${plan}/scheduled_transactions`]: {
    data: {
      scheduled_transactions: [
        {
          id: "s1",
          date_first: "2026-01-09",
          date_next: "2026-11-09",
          frequency: "monthly",
          amount: 192340,
          memo: null,
          account_id: "a1",
          payee_name: "Gig",
          category_id: "c0",
          category_name: "Inflow: Ready to Assign",
          deleted: false
        }
      ]
    }
  },
  [`/v1/plans/${plan}/transactions`]: {
    data: {
      transactions: [
        {
          id: "t1",
          date: "2026-10-20",
          amount: -1299990,
          memo: "#wf ipad",
          account_id: "a1",
          payee_name: "Apple",
          category_id: "c7",
          transfer_account_id: null,
          deleted: false,
          subtransactions: []
        },
        {
          id: "t2",
          date: "2026-10-21",
          amount: -60000,
          memo: null,
          account_id: "a1",
          payee_name: "Shop",
          category_id: null,
          transfer_account_id: null,
          deleted: false,
          subtransactions: [
            { id: "t2a", transaction_id: "t2", amount: -40000, memo: "#wf ray-ban", category_id: "c7", deleted: false },
            { id: "t2b", transaction_id: "t2", amount: -20000, memo: null, category_id: "c1", deleted: false }
          ]
        }
      ]
    }
  }
}

const fake = Effect.gen(function* () {
  const seen = yield* Ref.make<ReadonlyArray<string>>([])

  const answer = Effect.fn(function* (request: HttpClientRequest.HttpClientRequest, url: URL) {
    yield* Ref.update(seen, (all) => [
      ...all,
      `${request.method} ${url.pathname}${url.search} ${request.headers["authorization"]}`
    ])
    const body = bodies[url.pathname]
    const status = body === undefined ? 401 : 200
    const payload = body ?? { error: { id: "401", name: "unauthorized", detail: "Unauthorized" } }

    return HttpClientResponse.fromWeb(request, new Response(JSON.stringify(payload), { status }))
  })

  const client = HttpClient.make(answer)

  return { seen, layer: YnabClient.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, client))) }
})

describe("the YNAB client", () => {
  it.effect(
    "reads plans, categories with their targets, accounts, this month, every month's totals, schedules, any month's categories and the transactions since a day, split lines included, with the token",
    () =>
      Effect.gen(function* () {
        const { seen, layer } = yield* fake

        const read = Effect.gen(function* () {
          const ynab = yield* YnabClient

          return yield* Effect.all({
            plans: ynab.plans("secret"),
            groups: ynab.categories("secret", plan),
            accounts: ynab.accounts("secret", plan),
            month: ynab.currentMonth("secret", plan),
            months: ynab.months("secret", plan),
            scheduled: ynab.scheduledTransactions("secret", plan),
            october: ynab.month("secret", plan, "2026-10-01"),
            spent: ynab.transactions("secret", plan, "2026-10-01")
          })
        }).pipe(Effect.provide(layer))

        const { plans, groups, accounts, month, months, scheduled, october, spent } = yield* read

        assert.strictEqual(plans[0]?.name, "PAYEE")
        assert.strictEqual(groups[0]?.categories[0]?.goal_target, 1149140)
        assert.strictEqual(accounts[0]?.balance, 2827430)
        assert.strictEqual(month.to_be_budgeted, 5260)
        assert.deepStrictEqual(months, [
          { month: "2026-10-01", budgeted: 21286470, to_be_budgeted: 293680, deleted: false },
          { month: "2026-11-01", budgeted: 4605190, to_be_budgeted: 0, deleted: false }
        ])
        assert.strictEqual(scheduled[0]?.payee_name, "Gig")
        assert.deepStrictEqual(october.categories, [
          { id: "c9", name: "Savings 2026", budgeted: 5000000, activity: -5000000, balance: 0, deleted: false }
        ])
        const sent = yield* Ref.get(seen)
        assert.deepStrictEqual(sent, [
          "GET /v1/plans Bearer secret",
          `GET /v1/plans/${plan}/categories Bearer secret`,
          `GET /v1/plans/${plan}/accounts Bearer secret`,
          `GET /v1/plans/${plan}/months/current Bearer secret`,
          `GET /v1/plans/${plan}/months Bearer secret`,
          `GET /v1/plans/${plan}/scheduled_transactions Bearer secret`,
          `GET /v1/plans/${plan}/months/2026-10-01 Bearer secret`,
          `GET /v1/plans/${plan}/transactions?since_date=2026-10-01 Bearer secret`
        ])
        assert.deepStrictEqual(
          spent.map((each) => [each.id, each.memo, each.category_id, each.amount]),
          [
            ["t1", "#wf ipad", "c7", -1299990],
            ["t2", null, null, -60000]
          ]
        )
        assert.deepStrictEqual(
          spent[1]?.subtransactions.map((line) => [line.id, line.memo, line.category_id, line.amount]),
          [
            ["t2a", "#wf ray-ban", "c7", -40000],
            ["t2b", null, "c1", -20000]
          ]
        )
      })
  )

  it.effect("a refused request fails with YNAB's status and message", () =>
    Effect.gen(function* () {
      const { layer } = yield* fake

      const error = yield* Effect.flip(
        Effect.gen(function* () {
          const ynab = yield* YnabClient

          return yield* ynab.categories("secret", "nope")
        }).pipe(Effect.provide(layer))
      )

      assert.deepStrictEqual([error._tag, error.status, error.detail], ["YnabError", 401, "Unauthorized"])
      assert.strictEqual(error.message, "YNAB refused the request (401): Unauthorized")
    })
  )

  it.effect(
    "YNAB being unreachable, a refusal with no reason and a reply in an unknown shape are each a YnabError",
    () =>
      Effect.gen(function* () {
        const client = HttpClient.make((request, url) =>
          url.pathname === "/v1/plans"
            ? Effect.fail(
                new HttpClientError.HttpClientError({
                  reason: new HttpClientError.TransportError({ request, description: "offline" })
                })
              )
            : Effect.succeed(
                HttpClientResponse.fromWeb(
                  request,
                  url.pathname.endsWith("/accounts")
                    ? new Response("<html>down</html>", { status: 503 })
                    : new Response(JSON.stringify({ data: { month: { month: 1 } } }), { status: 200 })
                )
              )
        )

        const layer = YnabClient.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, client)))

        const failures = yield* Effect.gen(function* () {
          const ynab = yield* YnabClient

          return yield* Effect.all([
            Effect.flip(ynab.plans("secret")),
            Effect.flip(ynab.accounts("secret", plan)),
            Effect.flip(ynab.currentMonth("secret", plan)),
            Effect.flip(ynab.month("secret", plan, "2026-10-01"))
          ])
        }).pipe(Effect.provide(layer))

        assert.deepStrictEqual(
          failures.map((error) => error.status),
          [0, 503, 200, 200]
        )
        assert.strictEqual(failures[1]?.detail, "No reason given")
      })
  )
})

const scheduledOne = {
  id: "s9",
  date_first: "2026-11-13",
  date_next: "2026-11-13",
  frequency: "never",
  amount: -2203100,
  memo: "Wish Farm: w1",
  account_id: "a1",
  payee_name: "Tablet",
  category_id: "c9",
  category_name: "Tablet",
  deleted: false
}

const writer = Effect.gen(function* () {
  const seen = yield* Ref.make<ReadonlyArray<string>>([])

  const answer = Effect.fn(function* (request: HttpClientRequest.HttpClientRequest, url: URL) {
    const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : ""
    yield* Ref.update(seen, (all) => [...all, `${request.method} ${url.pathname} ${body}`])
    const gone = url.pathname.endsWith("/scheduled_transactions/gone")
    const status = request.method === "POST" ? 201 : gone ? 404 : 200

    const payload = gone
      ? { error: { id: "404", name: "not_found", detail: "Not found" } }
      : { data: { scheduled_transaction: scheduledOne, category: { id: "c-new" }, category_group: { id: "g-new" } } }

    return HttpClientResponse.fromWeb(request, new Response(JSON.stringify(payload), { status }))
  })

  return {
    seen,
    layer: YnabClient.layer.pipe(Layer.provide(Layer.succeed(HttpClient.HttpClient, HttpClient.make(answer))))
  }
})

describe("writing to YNAB", () => {
  it.effect("sets and clears targets, and creates, moves, reads back and deletes scheduled transactions", () =>
    Effect.gen(function* () {
      const { seen, layer } = yield* writer

      const purchase = {
        account_id: "a1",
        date: "2026-11-13",
        amount: -2203100,
        category_id: "c9",
        memo: "Wish Farm: w1",
        frequency: "never" as const,
        payee_name: "Tablet"
      }

      const results = yield* Effect.gen(function* () {
        const ynab = yield* YnabClient
        yield* ynab.setTarget("secret", plan, "c9", { amount: 2203100, date: "2026-11-13" })
        yield* ynab.setTarget("secret", plan, "c9", null)
        yield* ynab.moveCategory("secret", plan, "c9", "g-done")
        const created = yield* ynab.createScheduled("secret", plan, purchase)
        const moved = yield* ynab.updateScheduled("secret", plan, "s9", { ...purchase, date: "2026-11-27" })
        const found = yield* ynab.scheduledTransaction("secret", plan, "s9")
        const missing = yield* ynab.scheduledTransaction("secret", plan, "gone")
        yield* ynab.deleteScheduled("secret", plan, "s9")

        return { created, moved, found, missing }
      }).pipe(Effect.provide(layer))

      assert.strictEqual(results.created.id, "s9")
      assert.strictEqual(results.moved.id, "s9")
      assert.isTrue(Option.isSome(results.found))
      assert.isTrue(Option.isNone(results.missing))
      const sent = yield* Ref.get(seen)
      assert.deepStrictEqual(sent, [
        `PATCH /v1/plans/${plan}/categories/c9 {"category":{"goal_target":2203100,"goal_target_date":"2026-11-13","goal_needs_whole_amount":true}}`,
        `PATCH /v1/plans/${plan}/categories/c9 {"category":{"goal_target":null}}`,
        `PATCH /v1/plans/${plan}/categories/c9 {"category":{"category_group_id":"g-done"}}`,
        `POST /v1/plans/${plan}/scheduled_transactions {"scheduled_transaction":${JSON.stringify(purchase)}}`,
        `PUT /v1/plans/${plan}/scheduled_transactions/s9 {"scheduled_transaction":${JSON.stringify({ ...purchase, date: "2026-11-27" })}}`,
        `GET /v1/plans/${plan}/scheduled_transactions/s9 `,
        `GET /v1/plans/${plan}/scheduled_transactions/gone `,
        `DELETE /v1/plans/${plan}/scheduled_transactions/s9 `
      ])
    })
  )

  it.effect("creates a category group and a category, and sets what a category has assigned for a month", () =>
    Effect.gen(function* () {
      const { seen, layer } = yield* writer

      const made = yield* Effect.gen(function* () {
        const ynab = yield* YnabClient
        const group = yield* ynab.createCategoryGroup("secret", plan, "Wish Farm")
        const category = yield* ynab.createCategory("secret", plan, group, "Habit reward")
        yield* ynab.setAssigned("secret", plan, "2026-11-01", category, 250000)

        return [group, category]
      }).pipe(Effect.provide(layer))

      assert.deepStrictEqual(made, ["g-new", "c-new"])
      const sent = yield* Ref.get(seen)
      assert.deepStrictEqual(sent, [
        `POST /v1/plans/${plan}/category_groups {"category_group":{"name":"Wish Farm"}}`,
        `POST /v1/plans/${plan}/categories {"category":{"name":"Habit reward","category_group_id":"g-new"}}`,
        `PATCH /v1/plans/${plan}/months/2026-11-01/categories/c-new {"category":{"budgeted":250000}}`
      ])
    })
  )
})
