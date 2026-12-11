import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Traces } from "@sth-life/framework/Traces.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { createApiToken, revokeApiToken } from "@sth-life/framework/account/handlers.ts"
import { getProfile, updatePreferences } from "../src/features/account/handlers.ts"
import { logIn, logOut, oidcLogin, signUp } from "@sth-life/framework/account/sessions.ts"
import { asActor, atNow, credentials, TestServices } from "./support.ts"

const Traced = TestServices.pipe(Layer.provideMerge(Traces.layer))

const traceOf = Effect.fnUntraced(function* <A, E, R>(flow: Effect.Effect<A, E, R>) {
  const traces = yield* Traces
  yield* traces.clear
  yield* flow

  return yield* traces.paths
})

const under = (root: string, steps: ReadonlyArray<string>) => [root, ...steps.map((step) => `${root} > ${step}`)]

const provisioning = [
  "Identity.provisionUser",
  "Identity.provisionUser > IdentityRepo.findUserBySubject",
  "Identity.provisionUser > IdentityRepo.findUserBySubject > sqlite",
  "Identity.provisionUser > IdentityRepo.insertUser",
  "Identity.provisionUser > IdentityRepo.insertUser > sqlite"
]

const sessionIssued = [
  "Identity.issueSession",
  "Identity.issueSession > IdentityRepo.insertSession",
  "Identity.issueSession > IdentityRepo.insertSession > sqlite"
]

const seedingDashboards = [
  "Dashboards.seedDefaults",
  "Dashboards.seedDefaults > Dashboards.list",
  "Dashboards.seedDefaults > Dashboards.list > DashboardsRepo.list",
  "Dashboards.seedDefaults > Dashboards.list > DashboardsRepo.list > LiveStore.query",
  ...Array.from({ length: 2 }, () => [
    "Dashboards.seedDefaults > Dashboards.create",
    "Dashboards.seedDefaults > Dashboards.create > DashboardsRepo.insert",
    "Dashboards.seedDefaults > Dashboards.create > DashboardsRepo.insert > LiveStore.commit",
    "Dashboards.seedDefaults > Dashboards.create > DashboardsRepo.insert > LiveStore.reachedLeader"
  ]).flat()
]

const inTransaction = (steps: ReadonlyArray<string>) => under("sql.transaction", ["BEGIN", ...steps, "COMMIT"])

const signedUp = Effect.gen(function* () {
  const identity = yield* Identity
  yield* signUp(credentials)

  return asActor({ userId: yield* identity.logIn(credentials) })
})

describe("traces", () => {
  it.effect(
    "signing up checks the username, provisions the person, stores the password, seeds the default dashboards and opens a session",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const traces = yield* Traces

        const trace = yield* traceOf(signUp(credentials))
        assert.deepStrictEqual(
          trace,
          under(
            "Account.signUp",
            inTransaction([
              "Identity.signUp",
              "Identity.signUp > IdentityRepo.findPassword",
              "Identity.signUp > IdentityRepo.findPassword > sqlite",
              ...provisioning.map((step) => `Identity.signUp > ${step}`),
              "Identity.signUp > Passwords.hash",
              "Identity.signUp > IdentityRepo.insertPassword",
              "Identity.signUp > IdentityRepo.insertPassword > sqlite",
              ...seedingDashboards,
              ...sessionIssued
            ])
          )
        )
        const attributes = yield* traces.attributesOf("Identity.signUp")
        assert.deepInclude(attributes, { "identity.username": "shane" })
      }).pipe(Effect.provide(Traced))
  )

  it.effect("logging in looks the password up, verifies it and opens a session", () =>
    Effect.gen(function* () {
      yield* atNow
      const traces = yield* Traces
      yield* signUp(credentials)

      const trace = yield* traceOf(logIn(credentials))
      assert.deepStrictEqual(
        trace,
        under(
          "Account.logIn",
          inTransaction([
            "Identity.logIn",
            "Identity.logIn > IdentityRepo.findPassword",
            "Identity.logIn > IdentityRepo.findPassword > sqlite",
            "Identity.logIn > Passwords.verify",
            ...sessionIssued
          ])
        )
      )
      const attributes = yield* traces.attributesOf("Identity.logIn")
      assert.deepInclude(attributes, { "identity.username": "shane" })
    }).pipe(Effect.provide(Traced))
  )

  it.effect("logging out ends the session", () =>
    Effect.gen(function* () {
      yield* atNow
      const session = yield* signUp(credentials)

      const trace = yield* traceOf(logOut(session))
      assert.deepStrictEqual(
        trace,
        under(
          "Account.logOut",
          inTransaction([
            "Identity.endSession",
            "Identity.endSession > IdentityRepo.endSession",
            "Identity.endSession > IdentityRepo.endSession > sqlite"
          ])
        )
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect(
    "signing in with Pocket ID provisions the person, seeds the dashboards and opens a session, with no password involved",
    () =>
      Effect.gen(function* () {
        yield* atNow

        const trace = yield* traceOf(
          oidcLogin({ subject: Subject.make("pocket-id|x"), displayName: DisplayName.make("X") })
        )

        assert.deepStrictEqual(
          trace,
          under("Account.oidcLogin", inTransaction([...provisioning, ...seedingDashboards, ...sessionIssued]))
        )
      }).pipe(Effect.provide(Traced))
  )

  it.effect("a session cookie and an agent token are each resolved with one lookup", () =>
    Effect.gen(function* () {
      yield* atNow
      const resolver = yield* ActorResolver

      const sessionTrace = yield* traceOf(resolver.fromSession("cookie"))
      assert.deepStrictEqual(
        sessionTrace,
        under("ActorResolver.fromSession", [
          "IdentityRepo.findUserIdBySession",
          "IdentityRepo.findUserIdBySession > sqlite"
        ])
      )
      const tokenTrace = yield* traceOf(resolver.fromApiToken("token"))
      assert.deepStrictEqual(
        tokenTrace,
        under("ActorResolver.fromApiToken", [
          "IdentityRepo.findUserIdByApiToken",
          "IdentityRepo.findUserIdByApiToken > sqlite"
        ])
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("every account action is one span named after it, around one transaction", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp

      const created = yield* traceOf(createApiToken.run({ name: ApiTokenName.make("Codex") }).pipe(run))
      assert.deepStrictEqual(
        created,
        under(
          "CreateApiToken",
          inTransaction([
            "Identity.issueApiToken",
            "Identity.issueApiToken > IdentityRepo.insertApiToken",
            "Identity.issueApiToken > IdentityRepo.insertApiToken > sqlite"
          ])
        )
      )

      const profileTrace = yield* traceOf(getProfile.run({ withTokens: true }).pipe(run))
      assert.deepStrictEqual(
        profileTrace,
        under(
          "GetProfile",
          inTransaction([
            "Identity.profile",
            "Identity.profile > IdentityRepo.findUser",
            "Identity.profile > IdentityRepo.findUser > sqlite",
            "Identity.profile > IdentityRepo.findUsername",
            "Identity.profile > IdentityRepo.findUsername > sqlite",
            "AppSettings.of",
            "AppSettings.of > IdentityRepo.settingsOf",
            "AppSettings.of > IdentityRepo.settingsOf > sqlite",
            "Identity.today",
            "Identity.today > Identity.dayClock",
            "Identity.today > Identity.dayClock > IdentityRepo.findUser",
            "Identity.today > Identity.dayClock > IdentityRepo.findUser > sqlite",
            "Identity.listApiTokens",
            "Identity.listApiTokens > IdentityRepo.listApiTokens",
            "Identity.listApiTokens > IdentityRepo.listApiTokens > sqlite"
          ])
        )
      )

      const preferencesTrace = yield* traceOf(updatePreferences.run({}).pipe(run))
      assert.deepStrictEqual(
        preferencesTrace,
        under(
          "UpdatePreferences",
          inTransaction([
            "Identity.updatePreferences",
            "Identity.updatePreferences > IdentityRepo.findUser",
            "Identity.updatePreferences > IdentityRepo.findUser > sqlite",
            "Identity.updatePreferences > IdentityRepo.savePreferences",
            "Identity.updatePreferences > IdentityRepo.savePreferences > sqlite",
            "AppSettings.update",
            "AppSettings.update > AppSettings.of",
            "AppSettings.update > AppSettings.of > IdentityRepo.settingsOf",
            "AppSettings.update > AppSettings.of > IdentityRepo.settingsOf > sqlite",
            "AppSettings.update > IdentityRepo.mergeSettings",
            "AppSettings.update > IdentityRepo.mergeSettings > sqlite"
          ])
        )
      )

      const tokens = yield* getProfile.run({ withTokens: true }).pipe(run)
      const tokenId = tokens.tokens[0]?.id

      if (tokenId === undefined) return yield* Effect.die("the token was not created")
      const revokeTrace = yield* traceOf(revokeApiToken.run({ tokenId }).pipe(run))
      assert.deepStrictEqual(
        revokeTrace,
        under(
          "RevokeApiToken",
          inTransaction([
            "Identity.revokeApiToken",
            "Identity.revokeApiToken > IdentityRepo.revokeApiToken",
            "Identity.revokeApiToken > IdentityRepo.revokeApiToken > sqlite"
          ])
        )
      )
    }).pipe(Effect.provide(Traced))
  )
})
