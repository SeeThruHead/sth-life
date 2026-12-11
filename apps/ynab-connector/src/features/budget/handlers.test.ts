import { assert, describe, it } from "@effect/vitest"
import { Effect, Fiber, Ref } from "effect"
import { TestClock } from "effect/testing"
import { CommandId } from "@sth-life/budget-contract/Budget.ts"
import { Person } from "@sth-life/framework/Internal.ts"
import { connector } from "../../../test/support.ts"

const shane = Person.make("https://id.example/|shane")
const command = (id: string) => CommandId.make(id)

describe("the YNAB connector", () => {
  it.effect(
    "connects a person to their most recently changed budget, reads it for them, and forgets them on disconnect",
    () =>
      Effect.gen(function* () {
        const { fake, budget } = yield* connector
        const before = yield* budget.Connection({ person: shane })
        const connected = yield* budget.Connect({ person: shane, token: "good" })
        const shown = yield* budget.Connection({ person: shane })
        yield* budget.Categories({ person: shane })
        yield* budget.Accounts({ person: shane })
        yield* budget.CurrentMonth({ person: shane })
        const months = yield* budget.Months({ person: shane })
        const october = yield* budget.MonthOf({ person: shane, month: "2026-10-01" })
        yield* budget.Scheduled({ person: shane })
        yield* budget.Transactions({ person: shane, since: "2026-10-01" })
        yield* budget.Payees({ person: shane })
        yield* budget.Disconnect({ person: shane })
        const after = yield* Effect.flip(budget.Categories({ person: shane }))

        assert.isNull(before)
        assert.deepStrictEqual([connected, shown], [{ planName: "My budget" }, { planName: "My budget" }])
        assert.strictEqual(october.categories[0]?.budgeted, 100000)
        assert.deepStrictEqual(
          months.map((each) => each.month),
          ["2026-10-01"]
        )
        assert.deepStrictEqual((yield* Ref.get(fake)).calls, [
          "categories good p-new",
          "accounts good p-new",
          "current good p-new",
          "months good p-new",
          "scheduled good p-new",
          "transactions good p-new 2026-10-01",
          "payees good p-new"
        ])
        assert.strictEqual(after.message, "no YNAB account is connected")
      }).pipe(Effect.scoped)
  )

  it.effect("a token YNAB refuses, or an account with no budgets, isn't connected", () =>
    Effect.gen(function* () {
      const { budget } = yield* connector
      const refused = yield* Effect.flip(budget.Connect({ person: shane, token: "nope" }))
      const empty = yield* Effect.flip(budget.Connect({ person: shane, token: "empty" }))

      assert.strictEqual(refused.message, "YNAB refused the request (401): Unauthorized")
      assert.strictEqual(empty.message, "that YNAB account has no budgets")
      const connection = yield* budget.Connection({ person: shane })
      assert.isNull(connection)
    }).pipe(Effect.scoped)
  )

  it.effect("passes targets, moves and unscheduling through, and an already deleted schedule is fine", () =>
    Effect.gen(function* () {
      const { fake, budget } = yield* connector
      yield* budget.Connect({ person: shane, token: "good" })
      yield* budget.SetTarget({
        person: shane,
        commandId: command("t1"),
        categoryId: "c-fun",
        target: { amount: 2000000, date: null }
      })
      yield* budget.SetTarget({ person: shane, commandId: command("t2"), categoryId: "c-fun", target: null })
      yield* budget.MoveCategory({ person: shane, commandId: command("m1"), categoryId: "c-fun", groupId: "g-done" })
      yield* budget.Unschedule({ person: shane, commandId: command("u1"), scheduledId: "s1" })
      yield* budget.Unschedule({ person: shane, commandId: command("u2"), scheduledId: "gone" })

      const broken = yield* Effect.flip(
        budget.Unschedule({ person: shane, commandId: command("u3"), scheduledId: "refused" })
      )

      assert.deepStrictEqual((yield* Ref.get(fake)).calls, [
        "target c-fun 2000000",
        "target c-fun none",
        "move c-fun g-done",
        "unschedule s1"
      ])
      assert.strictEqual(broken.message, "YNAB refused the request (500): Broken")
    }).pipe(Effect.scoped)
  )

  it.effect(
    "assigning adds to what's there, and a retry of the same command sets the same amount instead of adding again",
    () =>
      Effect.gen(function* () {
        const { fake, budget } = yield* connector
        yield* budget.Connect({ person: shane, token: "good" })

        const hold = {
          person: shane,
          commandId: command("hold-1"),
          categoryId: "c-fun",
          month: "2026-11-01",
          change: 250000
        }

        yield* Ref.update(fake, (state) => ({ ...state, failNextAssign: true }))
        const lost = yield* Effect.flip(budget.Assign(hold))
        const first = yield* budget.Assign(hold)
        const again = yield* budget.Assign(hold)

        const missing = yield* Effect.flip(
          budget.Assign({ ...hold, commandId: command("hold-2"), categoryId: "c-none" })
        )

        assert.strictEqual(lost.message, "YNAB refused the request (0): connection reset")
        assert.deepStrictEqual([first, again], [{ assigned: 350000 }, { assigned: 350000 }])
        assert.deepStrictEqual((yield* Ref.get(fake)).calls, [
          "assign 2026-11-01 c-fun 350000",
          "assign 2026-11-01 c-fun 350000"
        ])
        assert.strictEqual(missing.message, "that category isn't in the budget")
      }).pipe(Effect.scoped)
  )

  it.effect("finds a category by group and name, or makes what's missing; hidden groups don't count", () =>
    Effect.gen(function* () {
      const { fake, budget } = yield* connector
      yield* budget.Connect({ person: shane, token: "good" })

      const ensure = (group: string, name: string, id: string) =>
        budget.EnsureCategory({ person: shane, commandId: command(id), group, name })

      const found = yield* ensure("Spending", "Discretionary", "e1")
      const added = yield* ensure("Spending", "Treats", "e2")
      const fresh = yield* ensure("Wish Farm", "Habit reward", "e3")

      assert.deepStrictEqual(
        [found, added, fresh],
        [{ categoryId: "c-fun" }, { categoryId: "c-made" }, { categoryId: "c-made" }]
      )
      assert.deepStrictEqual(
        (yield* Ref.get(fake)).calls.filter((call) => call.startsWith("create")),
        ["create category Treats in g-spend", "create group Wish Farm", "create category Habit reward in g-made"]
      )
    }).pipe(Effect.scoped)
  )

  it.effect("a caller without the suite's key is turned away", () =>
    Effect.gen(function* () {
      const { stranger } = yield* connector

      assert.strictEqual((yield* Effect.exit(stranger.Connection({ person: shane })))._tag, "Failure")
    }).pipe(Effect.scoped)
  )

  it.effect(
    "a busy YNAB is tried again a few times for writes that are safe to repeat, then the refusal comes back",
    () =>
      Effect.gen(function* () {
        const { fake, budget } = yield* connector
        yield* budget.Connect({ person: shane, token: "good" })

        const target = (id: string) =>
          budget.SetTarget({ person: shane, commandId: command(id), categoryId: "c-fun", target: null })

        yield* Ref.update(fake, (state) => ({ ...state, busyTargets: 2 }))
        const retried = yield* Effect.forkChild(target("b1"))
        yield* TestClock.adjust("10 seconds")
        yield* Fiber.join(retried)
        yield* Ref.update(fake, (state) => ({ ...state, busyTargets: 9 }))
        const givenUp = yield* Effect.forkChild(Effect.flip(target("b2")))
        yield* TestClock.adjust("1 minute")

        assert.strictEqual((yield* Fiber.join(givenUp)).message, "YNAB refused the request (503): busy")
        assert.deepStrictEqual((yield* Ref.get(fake)).calls, ["target c-fun none"])
      }).pipe(Effect.scoped)
  )
})
