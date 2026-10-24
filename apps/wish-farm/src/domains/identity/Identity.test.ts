import { assert, describe, it } from "@effect/vitest"
import { Cause, DateTime, Duration, Effect, Exit, Layer, Option, Schema } from "effect"
import { TestClock } from "effect/testing"
import { SqlClient, SqlError } from "effect/sql"
import { atNow, breakTable, credentials, Infrastructure } from "../../../test/support.ts"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { TimeZoneName } from "@sth-life/kernel/Day.ts"
import { UserId } from "../../kernel/Ids.ts"
import { Identity } from "./Identity.ts"
import { IdentityRepo, IdentityRepoError } from "./IdentityRepo.ts"
import { DisplayName, Password, Subject, Username } from "./Account.ts"
import { ApiTokenName } from "./ApiToken.ts"
import { Passwords } from "./Passwords.ts"

const TestLayer = Layer.mergeAll(Identity.layerNoDeps, Identity.actorResolverNoDeps).pipe(
  Layer.provideMerge(IdentityRepo.layer),
  Layer.provide(Passwords.bun),
  Layer.provideMerge(Infrastructure)
)

const corrupt = (statement: Effect.Effect<unknown, SqlError.SqlError>) => Effect.orDie(statement)

const refused = <A, E>(effect: Effect.Effect<A, E>) => Effect.map(Effect.exit(effect), Exit.hasDies)

const signedUp = Effect.gen(function* () {
  const identity = yield* Identity

  return yield* identity.signUp(credentials)
})

describe("Identity", () => {
  it.effect("provisions a user once per subject", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const claims = { subject: Subject.make("pocket-id|a"), displayName: DisplayName.make("A") }

      const first = yield* identity.provisionUser(claims)
      const second = yield* identity.provisionUser(claims)

      assert.strictEqual(first, second)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("signs up with a username and logs in with the same password", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* signedUp

      assert.strictEqual(yield* identity.logIn(credentials), userId)
      const profile = yield* identity.profile(userId)
      assert.strictEqual(profile.username, credentials.username)
      assert.strictEqual(profile.displayName, credentials.displayName)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("refuses a username that is already taken", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      yield* signedUp

      const error = yield* identity.signUp(credentials).pipe(Effect.flip)

      assert.strictEqual(error._tag, "UsernameTaken")
      assert.include(error.message, "shane")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("rejects a wrong password and an unknown username with the same error", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      yield* signedUp

      const wrong = yield* identity
        .logIn({ ...credentials, password: Password.make("not the password") })
        .pipe(Effect.flip)
      const unknown = yield* identity.logIn({ ...credentials, username: Username.make("nobody") }).pipe(Effect.flip)

      assert.strictEqual(wrong._tag, "BadCredentials")
      assert.strictEqual(unknown._tag, "BadCredentials")
      assert.strictEqual(wrong.message, unknown.message)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a session resolves to its user until it ends or expires", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const resolver = yield* ActorResolver
      const userId = yield* signedUp
      const session = yield* identity.issueSession(userId)
      const ended = yield* identity.issueSession(userId)

      assert.deepStrictEqual(yield* resolver.fromSession(session), Option.some(userId))
      yield* identity.endSession(ended)
      assert.deepStrictEqual(yield* resolver.fromSession(ended), Option.none())
      assert.deepStrictEqual(yield* resolver.fromSession("not a session"), Option.none())

      yield* TestClock.adjust(Duration.sum(Duration.days(30), Duration.seconds(1)))
      assert.deepStrictEqual(yield* resolver.fromSession(session), Option.none())
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a profile without a password has no username", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* identity.provisionUser({
        subject: Subject.make("pocket-id|b"),
        displayName: DisplayName.make("B")
      })

      assert.isNull((yield* identity.profile(userId)).username)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("updates only the preferences it is given and keeps them", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* signedUp

      const updated = yield* identity.updatePreferences(userId, {
        appearance: { look: "calm", palette: "dusk", mode: "dark" }
      })
      const reloaded = (yield* identity.profile(userId)).preferences

      assert.deepStrictEqual(reloaded, updated)
      assert.strictEqual(reloaded.timeZone, "America/Toronto")
      assert.strictEqual(reloaded.appearance.palette, "dusk")

      yield* identity.updatePreferences(userId, { timeZone: TimeZoneName.make("Asia/Tokyo") })
      assert.strictEqual((yield* identity.profile(userId)).preferences.timeZone, "Asia/Tokyo")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("today is the date in the person's own time zone", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-10-24T03:30:00Z")))
      const identity = yield* Identity
      const userId = yield* signedUp

      assert.strictEqual(yield* identity.today(userId), "2026-10-23")
      yield* identity.updatePreferences(userId, { timeZone: TimeZoneName.make("Asia/Tokyo") })
      assert.strictEqual(yield* identity.today(userId), "2026-10-24")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("tells who a user signs in as, so an admin can be named by login", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const resolver = yield* ActorResolver
      const userId = yield* identity.provisionUser({
        subject: Subject.make("pocket-id|b"),
        displayName: DisplayName.make("B")
      })

      assert.deepStrictEqual(yield* resolver.subjectOf(userId), Option.some("pocket-id|b"))
      assert.deepStrictEqual(
        yield* resolver.subjectOf(UserId.make("01900000-0000-7000-8000-0000000000ff")),
        Option.none()
      )
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("issues, lists, resolves and revokes agent tokens", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const resolver = yield* ActorResolver
      const userId = yield* signedUp

      const issued = yield* identity.issueApiToken(userId, ApiTokenName.make("Claude Code"))
      const listed = yield* identity.listApiTokens(userId)

      assert.deepStrictEqual(
        listed.map((token) => token.name),
        ["Claude Code"]
      )
      assert.deepStrictEqual(yield* resolver.fromApiToken(issued.secret), Option.some(userId))

      yield* identity.revokeApiToken(userId, issued.token.id)
      assert.deepStrictEqual(yield* resolver.fromApiToken(issued.secret), Option.none())
      assert.lengthOf(yield* identity.listApiTokens(userId), 0)

      const again = yield* identity.revokeApiToken(userId, issued.token.id).pipe(Effect.flip)
      assert.strictEqual(again._tag, "ApiTokenNotFound")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("old settings rows without every field decode with defaults", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const sql = yield* SqlClient.SqlClient
      const userId = yield* signedUp

      yield* sql`UPDATE identity_users SET settings = '{}' WHERE id = ${userId}`
      const preferences = (yield* identity.profile(userId)).preferences

      assert.strictEqual(preferences.appearance.look, "soft")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("repository failures surface as the repository's own defect, carrying the database's cause", () =>
    Effect.gen(function* () {
      yield* atNow
      yield* breakTable("identity_passwords")

      const exit = yield* signedUp.pipe(Effect.exit)
      const defect = Exit.isFailure(exit) ? Cause.squash(exit.cause) : undefined

      assert.isTrue(Schema.is(IdentityRepoError)(defect))
      assert.strictEqual(Schema.is(IdentityRepoError)(defect) ? defect._tag : "", "IdentityRepoError")
      assert.include(Schema.is(IdentityRepoError)(defect) ? String(defect.cause) : "", "SqlError")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a person who has no row dies with a message naming them", () =>
    Effect.gen(function* () {
      const identity = yield* Identity
      const missing = UserId.make("01900000-0000-7000-8000-000000000000")

      const exit = yield* identity.profile(missing).pipe(Effect.exit)

      assert.strictEqual(Exit.isFailure(exit) ? Cause.squash(exit.cause) : "", `actor ${missing} has no user row`)
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a corrupted row is refused rather than handed back", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const resolver = yield* ActorResolver
      const sql = yield* SqlClient.SqlClient
      const userId = yield* signedUp
      const session = yield* identity.issueSession(userId)
      const { secret } = yield* identity.issueApiToken(userId, ApiTokenName.make("Codex"))

      yield* corrupt(sql`UPDATE identity_sessions SET user_id = 'not-a-uuid'`)
      assert.isTrue(yield* refused(resolver.fromSession(session)))

      yield* corrupt(sql`UPDATE identity_api_tokens SET name = ''`)
      assert.isTrue(yield* refused(identity.listApiTokens(userId)))

      yield* corrupt(sql`UPDATE identity_api_tokens SET user_id = 'not-a-uuid'`)
      assert.isTrue(yield* refused(resolver.fromApiToken(secret)))

      yield* corrupt(sql`UPDATE identity_passwords SET password_hash = 'plain'`)
      assert.isTrue(yield* refused(identity.logIn(credentials)))

      yield* corrupt(sql`UPDATE identity_passwords SET username = 'Not A Handle'`)
      assert.isTrue(yield* refused(identity.profile(userId)))
    }).pipe(Effect.provide(TestLayer))
  )
})
