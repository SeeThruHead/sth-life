import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer, Option } from "effect"
import { UserId } from "@sth-life/kernel/Ids.ts"
import { Admins, entries, isAdmin, layer } from "./Admins.ts"
import { ActorResolver } from "./Authentication.ts"

const shane = UserId.make("01900000-0000-7000-8000-0000000000aa")
const guest = UserId.make("01900000-0000-7000-8000-0000000000bb")
const ghost = UserId.make("01900000-0000-7000-8000-0000000000cc")

const subjects = new Map([
  [shane, "https://pocketid.sthloc.vip/|f00d"],
  [guest, "password|guest"]
])

const Resolver = Layer.succeed(ActorResolver)(
  ActorResolver.of({
    fromSession: () => Effect.succeedNone,
    fromApiToken: () => Effect.succeedNone,
    userOf: () => Effect.succeedNone,
    subjectOf: (userId) => Effect.succeed(Option.fromNullishOr(subjects.get(userId)))
  })
)

const withSettings = (settings: Record<string, string>) =>
  layer.pipe(Layer.provide(Resolver), Layer.provide(ConfigProvider.layer(ConfigProvider.fromUnknown(settings))))

const checks = Effect.gen(function* () {
  const admins = yield* Admins

  return yield* Effect.forEach([shane, guest, ghost], admins.check)
})

describe("admins", () => {
  it("reads a comma-separated list, ignoring blanks and spaces", () => {
    assert.deepStrictEqual(entries(" pocket-id:f00d, ,username:guest,"), ["pocket-id:f00d", "username:guest"])
  })

  it.each([
    ["a Pocket ID login by its subject", "pocket-id:f00d", "https://pocketid.sthloc.vip/|f00d", true],
    ["another Pocket ID login", "pocket-id:beef", "https://pocketid.sthloc.vip/|f00d", false],
    ["a username, whatever its case", "username:Guest", "password|guest", true],
    ["a username that only looks like a Pocket ID", "pocket-id:guest", "password|guest", false],
    ["an entry of an unknown kind", "email:guest", "password|guest", false]
  ] as const)("matches %s", (_, entry, subject, expected) => {
    assert.strictEqual(isAdmin([entry], subject), expected)
  })

  it("the operator's super admin is always an admin, whatever the lists say", () => {
    assert.isTrue(isAdmin([], "operator|super-admin"))
  })

  it.effect("an app's admins are the suite's list and its own together", () =>
    Effect.gen(function* () {
      const withBoth = yield* checks.pipe(
        Effect.provide(withSettings({ SUITE_ADMINS: "pocket-id:f00d", ADMINS: "username:guest" }))
      )

      assert.deepStrictEqual(withBoth, [true, true, false])
      const withAppAdmins = yield* checks.pipe(Effect.provide(withSettings({ ADMINS: "pocket-id:f00d" })))
      assert.deepStrictEqual(withAppAdmins, [true, false, false])
      const withNone = yield* checks.pipe(Effect.provide(withSettings({})))
      assert.deepStrictEqual(withNone, [false, false, false])
    })
  )
})
