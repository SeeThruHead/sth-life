import { Effect, Layer, Option } from "effect"
import { SqlClient } from "effect/sql"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { SessionCookie } from "../src/Authentication.ts"
import { DisplayName, Password, Username } from "../src/identity/Account.ts"
import { Identity } from "../src/identity/Identity.ts"
import { IdentityRepo } from "../src/identity/IdentityRepo.ts"
import { Passwords } from "../src/identity/Passwords.ts"
import { Outbox } from "../src/Outbox.ts"
import { OutboxRepo } from "../src/OutboxRepo.ts"
import { Infrastructure } from "./support.ts"

export const credentials = {
  username: Username.make("shane"),
  password: Password.make("correct horse battery"),
  displayName: DisplayName.make("Shane")
}

export const AccountServices = Layer.mergeAll(
  Identity.layerNoDeps,
  Identity.actorResolverNoDeps,
  Outbox.withoutDeliveries.pipe(Layer.provide(OutboxRepo.layer)),
  SessionCookie.named("wish-farm")
).pipe(Layer.provideMerge(IdentityRepo.layer), Layer.provide(Passwords.bun), Layer.provideMerge(Infrastructure))

export const signedIn = Effect.flatMap(Identity, (identity) => identity.signUp(credentials))

export const asActor =
  (userId: UserId) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.provideService(effect, Actor, Actor.of({ userId }))

export const rowCount = Effect.fnUntraced(function* (table: string) {
  const sql = yield* SqlClient.SqlClient
  const rows = yield* sql<{ readonly n: number }>`SELECT count(*) AS n FROM ${sql(table)}`

  return rows[0]?.n ?? 0
})

export const someOrFail = <A>(option: Option.Option<A>) =>
  Option.match(option, { onNone: () => Effect.die("expected Some"), onSome: Effect.succeed })
