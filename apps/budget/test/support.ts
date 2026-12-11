import { BunCrypto } from "@effect/platform-bun"
import { DateTime, Effect, Layer, Option } from "effect"
import { TestClock } from "effect/testing"
import * as SeededRandom from "@sth-life/framework/SeededRandom.ts"
import { HttpClient } from "effect/http"
import { SqlClient } from "effect/sql"
import { migrations as own } from "../src/app/migrations.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"

const migrations = withPlatform(own)

import { declaration } from "../src/app/Definition.ts"
import { schema } from "../src/app/LiveSchema.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { DisplayName, Password, Subject, Username } from "@sth-life/framework/identity/Account.ts"
import * as Database from "@sth-life/framework/Database.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import { Stores } from "@sth-life/framework/Stores.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { UserId } from "../src/kernel/Ids.ts"
import { ownStore } from "@sth-life/kernel/Ids.ts"

export const Crypto = Layer.merge(SeededRandom.layer("budget"), BunCrypto.layerDigest)

const Storage = Layer.mergeAll(Life.live(schema), Snapshot.layer("budget", Effect.void)).pipe(
  Layer.provideMerge(Database.layer({ filename: ":memory:", migrations }))
)

export const Infrastructure = Layer.mergeAll(Storage, Crypto)

export const NoOutsideCalls = Layer.succeed(HttpClient.HttpClient)(
  HttpClient.make((request) => Effect.die(`a test tried to call ${request.url}`))
)

export const TestServices = Life.services(declaration, Passwords.bun).pipe(
  Layer.provide(NoOutsideCalls),
  Layer.provideMerge(Infrastructure)
)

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
