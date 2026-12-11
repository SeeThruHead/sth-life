import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { SqlClient } from "effect/sql"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { TestServices, atNow, goodBudgetToken, signedIn } from "../../../test/support.ts"
import { Budget } from "../../domains/budget/Budget.ts"
import { handingOver } from "./handover.ts"

const storedToken = (userId: string, sealed: string) =>
  Effect.flatMap(
    SqlClient.SqlClient,
    (sql) =>
      sql`INSERT INTO budget_connections (user_id, source, plan_id, plan_name, sealed_token, connected_at) VALUES (${userId}, 'ynab', 'p1', 'PAYEE', ${sealed}, '2026-10-24')`
  )

describe("handing stored YNAB tokens to the connector", () => {
  it.effect(
    "when the app starts, each stored token is queued; the outbox hands it over and Wish Farm forgets it, and one it can't open stays to be tried again",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const shane = yield* signedIn
        const identity = yield* Identity

        const other = yield* identity.provisionUser({
          subject: Subject.make("https://id.example/|other"),
          displayName: DisplayName.make("Other")
        })

        const sealed = yield* (yield* Vault).seal(goodBudgetToken)
        yield* storedToken(shane.userId, sealed)
        yield* storedToken(other, "garbage")
        yield* Layer.build(handingOver)
        yield* (yield* Outbox).deliverDue
        const budget = yield* Budget

        const tokenHolders = yield* budget.tokenHolders
        assert.deepStrictEqual(tokenHolders, [other])
        assert.strictEqual((yield* budget.connection(shane.userId))._tag, "Some")
      }).pipe(Effect.scoped, Effect.provide(TestServices))
  )
})
