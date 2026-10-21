import { BunCrypto } from "@effect/platform-bun"
import { DateTime, Effect, Layer } from "effect"
import { SqlClient } from "effect/sql"
import { TestClock, TestCrypto } from "effect/testing"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import * as Database from "../src/Database.ts"
import { migrations } from "../src/migrations.ts"

export const Crypto = TestCrypto.layer("sth-life").pipe(Layer.provide(BunCrypto.layer))

export const Infrastructure = Layer.mergeAll(Database.layer({ filename: ":memory:", migrations }), Crypto)

export const now = DateTime.makeUnsafe("2026-10-18T16:00:00Z")

export const atNow = TestClock.setTime(DateTime.toEpochMillis(now))

export const breakTable = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient

  yield* sql`DROP TABLE ${sql(table)}`
})

export const someone = Actor.of({ userId: UserId.make("01900000-0000-7000-8000-0000000000aa") })

export const asSomeone = <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.provideService(effect, Actor, someone)
