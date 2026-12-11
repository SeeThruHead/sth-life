import { BunCrypto } from "@effect/platform-bun"
import { DateTime, Effect, Layer, Option, Redacted } from "effect"
import { Base64Url } from "effect/encoding"
import { TestClock } from "effect/testing"
import * as SeededRandom from "@sth-life/framework/SeededRandom.ts"
import { SqlClient } from "effect/sql"
import { migrations as own } from "../src/app/migrations.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"

const migrations = withPlatform(own)

import { declarationWith } from "../src/app/Definition.ts"
import { schema } from "../src/app/LiveSchema.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { BudgetSource, BudgetUnavailable } from "../src/domains/budget/Budget.ts"
import type { BudgetSnapshot } from "../src/domains/budget/Snapshot.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { DisplayName, Password, Subject, Username } from "@sth-life/framework/identity/Account.ts"
import * as Database from "@sth-life/framework/Database.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { UserId } from "../src/kernel/Ids.ts"
import { cents, signedCents } from "../src/kernel/Money.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export const Crypto = Layer.merge(SeededRandom.layer("wish-farm"), BunCrypto.layerDigest)

const Storage = Layer.mergeAll(Life.live(schema), Snapshot.layer("wish-farm", Effect.void)).pipe(
  Layer.provideMerge(Database.layer({ filename: ":memory:", migrations }))
)

export const Infrastructure = Layer.mergeAll(Storage, Crypto)

export const budgetSnapshot: BudgetSnapshot = {
  cash: signedCents(526),
  completeGroupId: null,
  accounts: [],
  schedules: [
    {
      id: "s-pay",
      payee: "Income Employer",
      amount: cents(731273),
      inflow: true,
      frequency: "twiceAMonth",
      next: Day.make("2026-10-30"),
      categoryId: null,
      categoryName: "Inflow: Ready to Assign",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-rent",
      payee: "Rent",
      amount: cents(114914),
      inflow: false,
      frequency: "monthly",
      next: Day.make("2026-10-31"),
      categoryId: "c-rent",
      categoryName: "🏠 Housing",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-weekly",
      payee: "Coffee",
      amount: cents(500),
      inflow: false,
      frequency: "weekly",
      next: Day.make("2026-10-27"),
      categoryId: "c-coffee",
      categoryName: "Coffee",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    },
    {
      id: "s-blank",
      payee: "Nameless",
      amount: cents(100),
      inflow: false,
      frequency: "monthly",
      next: Day.make("2026-10-31"),
      categoryId: "c-long",
      categoryName: "A category name far too long to be an expense name in wish-farm, which stops at eighty",
      wish: false,
      memo: "",
      accountId: "a1",
      payeeId: null
    }
  ],
  targets: [
    {
      categoryId: "c-grocery",
      name: "🛒 Groceries",
      amount: cents(0),
      due: null,
      monthly: cents(10000),
      once: null,
      wish: false
    }
  ],
  categories: [
    { categoryId: "c-grocery", name: "🛒 Groceries", target: { amount: cents(10000), by: null }, months: [] },
    { categoryId: "c-fun", name: "Discretionary", target: null, months: [] }
  ],
  lines: [],
  held: [],
  wishCategories: [
    { categoryId: "c-kayak", name: "Kayak - 1200", group: "farm", target: null, balance: cents(30000), months: [] },
    {
      categoryId: "c-steam",
      name: "Drone",
      group: "farm",
      target: { amount: cents(50000), by: null },
      balance: cents(0),
      months: []
    },
    {
      categoryId: "c-hobby gear",
      name: "Hobby gear - 4000",
      group: "list",
      target: null,
      balance: cents(90000),
      months: []
    }
  ]
}

export const goodBudgetToken = "ynab-good"

export const FakeBudget = Layer.succeed(
  BudgetSource,
  BudgetSource.of({
    kind: "ynab",
    ensureCategory: () => Effect.succeed("c-held"),
    apply: () => Effect.void,
    connect: (_person, token) =>
      token === goodBudgetToken
        ? Effect.succeed({ planName: "PAYEE" })
        : Effect.fail(new BudgetUnavailable({ reason: "YNAB refused the token" })),
    disconnect: () => Effect.void,
    assign: () => Effect.void,
    snapshot: (person) =>
      person.endsWith("|someone")
        ? Effect.fail(new BudgetUnavailable({ reason: "YNAB refused the token" }))
        : Effect.succeed(budgetSnapshot)
  })
)

export const Budgeting = Layer.mergeAll(
  FakeBudget,
  Vault.layer(Redacted.make(Base64Url.encode(Uint8Array.from({ length: 32 }, () => 3))))
)

export const testDeclaration = declarationWith(Budgeting)

export const TestServices = Life.services(testDeclaration, Passwords.bun).pipe(Layer.provideMerge(Infrastructure))

export const now = DateTime.makeUnsafe("2026-10-24T16:00:00Z")

export const atNow = TestClock.setTime(DateTime.toEpochMillis(now))

export const at = (iso: string) => TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe(iso)))

export const signedIn = Effect.gen(function* () {
  const identity = yield* Identity

  const userId = yield* identity.provisionUser({
    subject: Subject.make("pocket-id|shane"),
    displayName: DisplayName.make("Shane")
  })

  return Actor.of({ userId })
})

export const credentials = {
  username: Username.make("shane"),
  password: Password.make("correct horse battery"),
  displayName: DisplayName.make("Shane")
}

export const asActor =
  (actor: Actor["Service"]) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, Exclude<R, Actor>> =>
    Effect.provideService(effect, Actor, actor)

export const rowCount = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM ${sql(table)}`

  return rows[0]?.n ?? 0
})

export const breakTable = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient

  yield* sql`DROP TABLE ${sql(table)}`
})

export const someOrFail = <A>(option: Option.Option<A>) =>
  Option.match(option, { onNone: () => Effect.die("expected Some"), onSome: Effect.succeed })

export const tokensOf = Effect.fnUntraced(function* (userId: UserId) {
  const identity = yield* Identity

  return (yield* identity.listApiTokens(userId)).length
})

export const breakStoreTable = Effect.fnUntraced(function* (userId: UserId, table: string) {
  const stores = yield* Stores
  const store = yield* stores.forStore(ownStore(userId))

  store.query({ query: `DROP TABLE ${table}`, bindValues: {} })
})

export const corruptStoreRows = Effect.fnUntraced(function* (userId: UserId, table: string) {
  const stores = yield* Stores
  const store = yield* stores.forStore(ownStore(userId))

  store.query({ query: `UPDATE ${table} SET data = '{"broken":true}'`, bindValues: {} })
})
