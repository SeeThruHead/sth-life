import { Effect, Layer, Schema } from "effect"
import { BudgetApi, CommandId } from "@sth-life/budget-contract/Budget.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { WishFarmApi } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { Peers, Refused, Unreachable } from "../features/rewards/peers.ts"

const names = { habits: "Habits", "wish-farm": "Wish Farm", ynab: "YNAB" } as const

type Unit = keyof typeof names

export const needed: ReadonlyArray<Unit> = ["habits", "wish-farm", "ynab"]

const isRefusal = Schema.is(
  Schema.Struct({ _tag: Schema.Literals(["BudgetRefused", "WishFarmRefused"]), reason: Schema.String })
)

const outage = (peer: Unit) => new Unreachable({ reason: `${names[peer]} can't be reached right now` })

const sorted = <A, E, R>(peer: Unit, call: Effect.Effect<A, E, R>) =>
  call.pipe(
    Effect.mapError((error) => (isRefusal(error) ? new Refused({ reason: error.reason }) : outage(peer))),
    Effect.catchDefect(() => Effect.fail(outage(peer)))
  )

const person = (value: string) => Internal.Person.make(value)

const notRunning = (peer: Unit) => new Unreachable({ reason: `${names[peer]} isn't running in this suite` })

export const layer = Layer.effect(
  Peers,
  Effect.gen(function* () {
    const budget = yield* Effect.option(Internal.client("ynab", BudgetApi))
    const wishFarm = yield* Effect.option(Internal.client("wish-farm", WishFarmApi))
    const present = yield* Internal.running
    const withBudget = Effect.fromOption(budget).pipe(Effect.mapError(() => notRunning("ynab")))
    const withWishFarm = Effect.fromOption(wishFarm).pipe(Effect.mapError(() => notRunning("wish-farm")))

    return Peers.of({
      missing: needed.filter((peer) => !present.has(peer)).map((peer) => names[peer]),
      connected: (who) =>
        withBudget.pipe(
          Effect.flatMap((client) => sorted("ynab", client.Connection({ person: person(who) }))),
          Effect.map((connection) => connection !== null),
          Effect.mapError((error) => new Unreachable({ reason: error.reason }))
        ),
      currentMonth: (who) =>
        Effect.flatMap(withBudget, (client) => sorted("ynab", client.CurrentMonth({ person: person(who) }))).pipe(
          Effect.map((month) => ({ month: month.month, readyToAssign: month.to_be_budgeted }))
        ),
      ensureCategory: (who, commandId) =>
        Effect.flatMap(withBudget, (client) =>
          sorted(
            "ynab",
            client.EnsureCategory({
              person: person(who),
              commandId: CommandId.make(commandId),
              group: "Wish Farm",
              name: "Habit reward"
            })
          )
        ).pipe(Effect.map((found) => found.categoryId)),
      assign: (assigning) =>
        Effect.flatMap(withBudget, (client) =>
          sorted(
            "ynab",
            client.Assign({
              person: person(assigning.person),
              commandId: CommandId.make(assigning.commandId),
              categoryId: assigning.categoryId,
              month: assigning.month,
              change: assigning.change
            })
          )
        ).pipe(Effect.asVoid),
      fund: (funding) =>
        Effect.flatMap(withWishFarm, (client) =>
          sorted("wish-farm", client.FundCurrentWish({ ...funding, person: person(funding.person) }))
        ).pipe(Effect.map((funded) => funded.wishName))
    })
  })
)
