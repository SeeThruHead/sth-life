import { assert, describe, it } from "@effect/vitest"
import { Cause, Context, Effect, Exit, Layer, Schema } from "effect"
import { SqlClient } from "effect/sql"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { atNow, Infrastructure } from "../../test/support.ts"
import * as AppSettings from "./AppSettings.ts"
import { DisplayName, Subject } from "./Account.ts"
import { Identity } from "./Identity.ts"
import { IdentityRepo } from "./IdentityRepo.ts"
import { Passwords } from "./Passwords.ts"

const Stored = Schema.Struct({
  away: Schema.Boolean.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(false))),
  share: Schema.Int.pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed(20)))
})

class Settings extends Context.Service<Settings, AppSettings.AppSettings<typeof Stored.Type>>()(
  "test/identity/Settings"
) {}

const TestLayer = Layer.mergeAll(AppSettings.layer(Settings, Stored), Identity.layerNoDeps).pipe(
  Layer.provideMerge(IdentityRepo.layer),
  Layer.provide(Passwords.bun),
  Layer.provideMerge(Infrastructure)
)

const someone = (name: string) =>
  Effect.flatMap(Identity, (identity) =>
    identity.provisionUser({ subject: Subject.make(`pocket-id|${name}`), displayName: DisplayName.make(name) })
  )

const dies = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.map(Effect.exit(effect), (exit) => (Exit.isFailure(exit) ? String(Cause.squash(exit.cause)) : ""))

describe("an app's own settings", () => {
  it.effect("start at the app's defaults and change only the keys given", () =>
    Effect.gen(function* () {
      yield* atNow
      const settings = yield* Settings
      const userId = yield* someone("a")

      const initial = yield* settings.of(userId)
      assert.deepStrictEqual(initial, { away: false, share: 20 })
      const updated = yield* settings.update(userId, { away: true })
      assert.deepStrictEqual(updated, { away: true, share: 20 })
      const reread = yield* settings.of(userId)
      assert.deepStrictEqual(reread, { away: true, share: 20 })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("and the framework's preferences never overwrite each other", () =>
    Effect.gen(function* () {
      yield* atNow
      const settings = yield* Settings
      const identity = yield* Identity
      const userId = yield* someone("b")

      yield* identity.updatePreferences(userId, { appearance: { look: "calm", palette: "dusk", mode: "dark" } })
      yield* settings.update(userId, { share: 50 })
      yield* identity.updatePreferences(userId, { hideFromAgents: true })

      const initial = yield* settings.of(userId)
      assert.deepStrictEqual(initial, { away: false, share: 50 })
      const preferences = (yield* identity.profile(userId)).preferences
      assert.strictEqual(preferences.appearance.palette, "dusk")
      assert.isTrue(preferences.hideFromAgents)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("are listed for everyone, in the order people joined", () =>
    Effect.gen(function* () {
      yield* atNow
      const settings = yield* Settings
      const first = yield* someone("c")
      const second = yield* someone("d")
      yield* settings.update(second, { away: true })

      const everyone = yield* settings.everyone
      assert.deepStrictEqual(everyone, [
        { userId: first, settings: { away: false, share: 20 } },
        { userId: second, settings: { away: true, share: 20 } }
      ])
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("die for a person with no row or a row that doesn't decode, rather than handing back defaults", () =>
    Effect.gen(function* () {
      yield* atNow
      const settings = yield* Settings
      const sql = yield* SqlClient.SqlClient
      const userId = yield* someone("e")
      const missing = UserId.make("01900000-0000-7000-8000-0000000000ff")

      const missingDeath = yield* dies(settings.of(missing))
      assert.strictEqual(missingDeath, `actor ${missing} has no user row`)
      yield* sql`UPDATE identity_users SET settings = '{"share":"lots"}' WHERE id = ${userId}`.pipe(Effect.orDie)
      const death = yield* dies(settings.of(userId))
      assert.notStrictEqual(death, "")
    }).pipe(Effect.provide(TestLayer))
  )
})
