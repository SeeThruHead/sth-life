import { Context, DateTime, Effect, Layer, Option } from "effect"
import { BudgetRefused } from "@sth-life/budget-contract/Budget.ts"
import type { Connected } from "@sth-life/budget-contract/Budget.ts"
import type { Person } from "@sth-life/framework/Internal.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import { ConnectionRepo } from "./ConnectionRepo.ts"
import { latestPlan } from "./Plan.ts"

export type Opened = { readonly token: string; readonly planId: string }

const refused = (error: { readonly message: string }) => new BudgetRefused({ reason: error.message })

export class Connections extends Context.Service<
  Connections,
  {
    connect(person: Person, token: string): Effect.Effect<Connected, BudgetRefused>
    disconnect(person: Person): Effect.Effect<void>
    connection(person: Person): Effect.Effect<Connected | null>
    open(person: Person): Effect.Effect<Opened, BudgetRefused>
  }
>()("ynab/domains/connections/Connections") {
  static readonly layerNoDeps: Layer.Layer<Connections, never, ConnectionRepo | Vault | YnabClient> = Layer.effect(
    Connections,
    Effect.gen(function* () {
      const repo = yield* ConnectionRepo
      const vault = yield* Vault
      const ynab = yield* YnabClient

      const connect = Effect.fn("Connections.connect")(function* (person: Person, token: string) {
        const plans = yield* ynab.plans(token).pipe(Effect.mapError(refused))

        const plan = yield* Effect.fromOption(Option.fromNullishOr(latestPlan(plans))).pipe(
          Effect.mapError(() => new BudgetRefused({ reason: "that YNAB account has no budgets" }))
        )

        const sealedToken = yield* vault.seal(token).pipe(Effect.mapError(refused))
        const now = yield* DateTime.now
        const connectedAt = DateTime.formatIso(now)
        yield* repo.save(person, { planId: plan.id, planName: plan.name, sealedToken, connectedAt })

        return { planName: plan.name }
      })

      const disconnect = Effect.fn("Connections.disconnect")(function* (person: Person) {
        yield* repo.remove(person)
      })

      const connection = Effect.fn("Connections.connection")(function* (person: Person) {
        const stored = yield* repo.find(person)

        return Option.match(stored, { onNone: () => null, onSome: (found) => ({ planName: found.planName }) })
      })

      const open = Effect.fn("Connections.open")(function* (person: Person) {
        const found = yield* repo.find(person)

        const stored = yield* Effect.fromOption(found).pipe(
          Effect.mapError(() => new BudgetRefused({ reason: "no YNAB account is connected" }))
        )

        const token = yield* vault.open(stored.sealedToken).pipe(Effect.mapError(refused))

        return { token, planId: stored.planId }
      })

      return Connections.of({ connect, disconnect, connection, open })
    })
  )
}
