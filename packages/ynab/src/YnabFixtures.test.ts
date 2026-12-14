import { cp, mkdtemp, readdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Option, Ref } from "effect"
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http"
import { YnabClient } from "./YnabClient.ts"
import * as YnabFixtures from "./YnabFixtures.ts"

const Fixtures = YnabFixtures.clientFromConfig.pipe(
  Layer.provide(
    ConfigProvider.layer(
      ConfigProvider.fromUnknown({ YNAB_FIXTURES: new URL("../fixtures", import.meta.url).pathname })
    )
  ),
  Layer.provide(FetchHttpClient.layer)
)

const token = "fixture"

const draft = {
  account_id: "a",
  date: "2026-11-01",
  amount: -10000,
  category_id: "c",
  memo: "memo",
  frequency: "never" as const
}

describe("YNAB sample fixtures", () => {
  it.effect("every read decodes through the client's schemas", () =>
    Effect.gen(function* () {
      const ynab = yield* YnabClient
      const plans = yield* ynab.plans(token)
      const plan = plans[0]

      if (plan === undefined) return assert.fail("the captured plans list is empty")

      assert.isAbove((yield* ynab.categories(token, plan.id)).length, 0)
      assert.isAbove((yield* ynab.accounts(token, plan.id)).length, 0)
      const current = yield* ynab.currentMonth(token, plan.id)
      assert.isDefined(current)
      assert.isAbove((yield* ynab.months(token, plan.id)).length, 0)
      const month = yield* ynab.month(token, plan.id, "2026-10-01")
      assert.isDefined(month)
      const spent = yield* ynab.transactions(token, plan.id, "2026-08-01")
      assert.isAbove(spent.length, 0)
      assert.isTrue(spent.every((each) => each.memo === null || each.memo === "memo"))
      assert.isTrue(spent.every((each) => each.cleared !== undefined))

      const partnered = spent.flatMap((each) => {
        const partner = spent.find((other) => other.id === each.transfer_transaction_id)

        return partner === undefined ? [] : [each.amount + partner.amount]
      })

      assert.isAbove(partnered.length, 0)
      assert.isTrue(partnered.every((total) => total === 0))
      const payees = yield* ynab.payees(token, plan.id)
      assert.isTrue(payees.some((payee) => payee.name === "Starting Balance"))
      assert.isTrue(payees.some((payee) => payee.transfer_account_id !== null))
      assert.isTrue((yield* ynab.accounts(token, plan.id)).every((account) => account.cleared_balance !== undefined))
      const scheduled = yield* ynab.scheduledTransactions(token, plan.id)
      const first = scheduled[0]

      if (first === undefined) return assert.fail("the captured scheduled transactions are empty")
      const found = yield* ynab.scheduledTransaction(token, plan.id, first.id)
      assert.isTrue(Option.isSome(found))
      const missing = yield* ynab.scheduledTransaction(token, plan.id, "missing")
      assert.isTrue(Option.isNone(missing))
    }).pipe(Effect.provide(Fixtures))
  )

  it.effect("the fixtures are exactly what the sample plan generator makes, so nothing captured can slip in", () =>
    Effect.gen(function* () {
      const files = yield* Effect.promise(async () => {
        const fixtures = new URL("../fixtures", import.meta.url).pathname
        const tools = new URL("../tools", import.meta.url).pathname
        const target = await mkdtemp(`${tmpdir()}/ynab-sample-`)

        Bun.spawnSync(["bun", `${tools}/sample-plan.ts`, `${tools}/sample-plan.json`, target])

        const names = (await readdir(fixtures)).toSorted()
        const made = (await readdir(target)).toSorted()

        const same = await Promise.all(
          names.map(
            async (name) =>
              (await Bun.file(`${fixtures}/${name}`).text()) === (await Bun.file(`${target}/${name}`).text())
          )
        )

        return { names, made, same }
      })

      assert.deepStrictEqual(files.names, files.made)
      assert.isTrue(files.same.every(Boolean))
    })
  )

  it.effect("without YNAB_FIXTURES the client talks to the real API", () =>
    Effect.gen(function* () {
      const ynab = yield* YnabClient
      assert.isFunction(ynab.plans)
    }).pipe(Effect.provide(YnabFixtures.clientFromConfig.pipe(Layer.provide(FetchHttpClient.layer))))
  )

  it.effect("a month with its own file answers from it, and every other month from the current one", () =>
    Effect.gen(function* () {
      const folder = yield* Effect.promise(async () => {
        const source = new URL("../fixtures", import.meta.url).pathname
        const target = await mkdtemp(`${tmpdir()}/ynab-months-`)
        await cp(source, target, { recursive: true })
        const current = await Bun.file(`${source}/month-current.json`).json()
        await Bun.write(
          `${target}/month-2026-08-01.json`,
          JSON.stringify({ data: { month: { ...current.data.month, month: "2026-08-01", note: "its own" } } })
        )

        return target
      })

      const months = yield* Effect.gen(function* () {
        const ynab = yield* YnabClient
        const own = yield* ynab.month(token, "plan", "2026-08-01")
        const other = yield* ynab.month(token, "plan", "2024-11-01")

        return [own.month, other.month]
      }).pipe(Effect.provide(YnabClient.layer.pipe(Layer.provide(YnabFixtures.http(folder)))))

      assert.strictEqual(months[0], "2026-08-01")
      assert.notStrictEqual(months[1], "2026-08-01")
    })
  )

  it.effect("read-only sends every read to YNAB and answers every write itself", () =>
    Effect.gen(function* () {
      const reached = yield* Ref.make<ReadonlyArray<string>>([])

      const real = Layer.succeed(HttpClient.HttpClient)(
        HttpClient.make((request) =>
          Effect.as(
            Ref.update(reached, (all) => [...all, `${request.method} ${request.url}`]),
            HttpClientResponse.fromWeb(
              request,
              new Response(JSON.stringify({ data: { plans: [], default_plan: null } }), { status: 200 })
            )
          )
        )
      )

      const answered = yield* Effect.gen(function* () {
        const ynab = yield* YnabClient
        const plans = yield* ynab.plans(token)
        const created = yield* ynab.createScheduled(token, "plan", draft)
        yield* ynab.setAssigned(token, "plan", "2026-11-01", "category", 250000)
        yield* ynab.deleteScheduled(token, "plan", "kept")

        return { plans: plans.length, created: created.id }
      }).pipe(
        Effect.provide(
          YnabClient.layer.pipe(
            Layer.provide(YnabFixtures.readOnly(new URL("../fixtures", import.meta.url).pathname)),
            Layer.provide(real)
          )
        )
      )

      assert.deepStrictEqual(answered, { plans: 0, created: "fixture-scheduled" })
      const requests = yield* Ref.get(reached)
      assert.deepStrictEqual(requests, ["GET https://api.ynab.com/v1/plans"])
    })
  )

  it.effect("writes are answered without changing anything, and an unknown path is a 404", () =>
    Effect.gen(function* () {
      const ynab = yield* YnabClient
      yield* ynab.setTarget(token, "plan", "category", { amount: 1000, date: null })
      yield* ynab.moveCategory(token, "plan", "category", "group")
      const created = yield* ynab.createScheduled(token, "plan", draft)
      const updated = yield* ynab.updateScheduled(token, "plan", "kept", draft)
      yield* ynab.deleteScheduled(token, "plan", "kept")
      const group = yield* ynab.createCategoryGroup(token, "plan", "Wish Farm")
      const category = yield* ynab.createCategory(token, "plan", group, "Habit reward")
      yield* ynab.setAssigned(token, "plan", "2026-11-01", category, 250000)
      const missing = yield* ynab.accounts(token, "plan/elsewhere").pipe(Effect.flip)

      assert.strictEqual(created.id, "fixture-scheduled")
      assert.strictEqual(updated.id, "kept")
      assert.deepStrictEqual([group, category], ["fixture-group", "fixture-category"])
      assert.strictEqual(missing.status, 404)
    }).pipe(Effect.provide(Fixtures))
  )
})
