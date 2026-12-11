import { assert, describe, it } from "@effect/vitest"
import { Cause, DateTime, Duration, Effect, Exit, Layer, Option, Schema } from "effect"
import { TestClock } from "effect/testing"
import { SqlClient, SqlError } from "effect/sql"
import { atNow, breakTable, Infrastructure } from "../../test/support.ts"
import { ActorResolver, AgentPrivacy } from "../Authentication.ts"
import { DayCutoffHour, TimeZoneName } from "@sth-life/kernel/Day.ts"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import { NewUserPreferences, defaultPreferences } from "./Preferences.ts"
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

const credentials = {
  username: Username.make("shane"),
  password: Password.make("correct horse battery"),
  displayName: DisplayName.make("Shane")
}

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

      const loggedIn = yield* identity.logIn(credentials)
      assert.strictEqual(loggedIn, userId)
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

      const active = yield* resolver.fromSession(session)
      assert.deepStrictEqual(active, Option.some(userId))
      yield* identity.endSession(ended)
      const endedSession = yield* resolver.fromSession(ended)
      assert.deepStrictEqual(endedSession, Option.none())
      const garbage = yield* resolver.fromSession("not a session")
      assert.deepStrictEqual(garbage, Option.none())

      yield* TestClock.adjust(Duration.sum(Duration.days(30), Duration.seconds(1)))
      const expired = yield* resolver.fromSession(session)
      assert.deepStrictEqual(expired, Option.none())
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

      const today = yield* identity.today(userId)
      assert.strictEqual(today, "2026-10-23")
      yield* identity.updatePreferences(userId, { timeZone: TimeZoneName.make("Asia/Tokyo") })
      const nextDay = yield* identity.today(userId)
      assert.strictEqual(nextDay, "2026-10-24")
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("a day starts at the person's cutoff hour, so a late night still counts as the day before", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(DateTime.toEpochMillis(DateTime.makeUnsafe("2026-10-24T05:30:00Z")))
      const identity = yield* Identity
      const today = yield* Today
      const userId = yield* signedUp

      const nextDay = yield* identity.today(userId)
      assert.strictEqual(nextDay, "2026-10-24")
      yield* identity.updatePreferences(userId, { dayCutoffHour: DayCutoffHour.make(2) })
      const backAgain = yield* identity.today(userId)
      assert.strictEqual(backAgain, "2026-10-23")
      const viaToday = yield* today.of(userId)
      assert.strictEqual(viaToday, "2026-10-23")
      assert.strictEqual((yield* identity.dayClock(userId)).cutoffHour, 2)
    }).pipe(Effect.provide(Identity.today.pipe(Layer.provideMerge(TestLayer))))
  )

  it.effect("a new person starts with the app's own defaults", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const userId = yield* signedUp

      const preferences = (yield* identity.profile(userId)).preferences

      assert.strictEqual(preferences.dayCutoffHour, 2)
      assert.strictEqual(preferences.timeZone, "Europe/London")
    }).pipe(
      Effect.provide(TestLayer),
      Effect.provideService(NewUserPreferences, {
        ...defaultPreferences,
        timeZone: TimeZoneName.make("Europe/London"),
        dayCutoffHour: DayCutoffHour.make(2)
      })
    )
  )

  it.effect("changing preferences keeps settings an app stores beside them", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const sql = yield* SqlClient.SqlClient
      const userId = yield* signedUp
      yield* sql`UPDATE identity_users SET settings = json_set(settings, '$.away', json('true')) WHERE id = ${userId}`

      yield* identity.updatePreferences(userId, { hideFromAgents: true })

      const [row] = yield* sql<{ readonly away: number; readonly hide: number }>`
        SELECT json_extract(settings, '$.away') AS away, json_extract(settings, '$.hideFromAgents') AS hide
        FROM identity_users WHERE id = ${userId}
      `

      assert.deepStrictEqual(row, { away: 1, hide: 1 })
    }).pipe(Effect.provide(TestLayer))
  )

  it.effect("an agent's answers hide amounts only for a person who chose that", () =>
    Effect.gen(function* () {
      yield* atNow
      const identity = yield* Identity
      const privacy = yield* AgentPrivacy
      const userId = yield* signedUp

      const byDefault = yield* privacy.hidesFromAgents(userId)
      assert.isFalse(byDefault)
      yield* identity.updatePreferences(userId, { hideFromAgents: true })
      const afterHiding = yield* privacy.hidesFromAgents(userId)
      assert.isTrue(afterHiding)
      const unknownUser = yield* privacy.hidesFromAgents(UserId.make("01900000-0000-7000-8000-0000000000ff"))
      assert.isFalse(unknownUser)
    }).pipe(Effect.provide(Identity.agentPrivacyNoDeps.pipe(Layer.provideMerge(TestLayer))))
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

      const subject = yield* resolver.subjectOf(userId)
      assert.deepStrictEqual(subject, Option.some("pocket-id|b"))
      const user = yield* resolver.userOf("pocket-id|b")
      assert.deepStrictEqual(user, Option.some(userId))
      const nobody = yield* resolver.userOf("pocket-id|nobody")
      assert.isTrue(Option.isNone(nobody))
      const unknownSubject = yield* resolver.subjectOf(UserId.make("01900000-0000-7000-8000-0000000000ff"))
      assert.deepStrictEqual(unknownSubject, Option.none())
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
      const issuedUser = yield* resolver.fromApiToken(issued.secret)
      assert.deepStrictEqual(issuedUser, Option.some(userId))

      yield* identity.revokeApiToken(userId, issued.token.id)
      const afterRevoke = yield* resolver.fromApiToken(issued.secret)
      assert.deepStrictEqual(afterRevoke, Option.none())
      const apiTokens = yield* identity.listApiTokens(userId)
      assert.lengthOf(apiTokens, 0)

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
      const sessionRefused = yield* refused(resolver.fromSession(session))
      assert.isTrue(sessionRefused)

      yield* corrupt(sql`UPDATE identity_api_tokens SET name = ''`)
      const tokensRefused = yield* refused(identity.listApiTokens(userId))
      assert.isTrue(tokensRefused)

      yield* corrupt(sql`UPDATE identity_api_tokens SET user_id = 'not-a-uuid'`)
      const apiTokenRefused = yield* refused(resolver.fromApiToken(secret))
      assert.isTrue(apiTokenRefused)

      yield* corrupt(sql`UPDATE identity_passwords SET password_hash = 'plain'`)
      const logInRefused = yield* refused(identity.logIn(credentials))
      assert.isTrue(logInRefused)

      yield* corrupt(sql`UPDATE identity_passwords SET username = 'Not A Handle'`)
      const profileRefused = yield* refused(identity.profile(userId))
      assert.isTrue(profileRefused)
    }).pipe(Effect.provide(TestLayer))
  )
})
