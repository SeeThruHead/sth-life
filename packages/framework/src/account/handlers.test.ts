import { assert, describe, it } from "@effect/vitest"
import { Effect } from "effect"
import { atNow } from "../../test/support.ts"
import { AccountServices as TestServices, asActor, signedIn } from "../../test/accounts.ts"
import { ApiTokenName } from "../identity/ApiToken.ts"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "./handlers.ts"

describe("account handlers", () => {
  it.effect("return the profile, and tokens only when asked", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      yield* createApiToken.run({ name: ApiTokenName.make("Claude Code") }).pipe(run)

      const plain = yield* getProfile.run({}).pipe(run)
      const withTokens = yield* getProfile.run({ withTokens: true }).pipe(run)

      assert.strictEqual(plain.profile.displayName, "Shane")
      assert.lengthOf(plain.tokens, 0)
      assert.deepStrictEqual(
        withTokens.tokens.map((token) => token.name),
        ["Claude Code"]
      )
    }).pipe(Effect.provide(TestServices))
  )

  it.effect("update preferences and revoke tokens", () =>
    Effect.gen(function* () {
      yield* atNow
      const actor = yield* signedIn
      const run = asActor(actor)
      const created = yield* createApiToken.run({ name: ApiTokenName.make("Codex") }).pipe(run)

      const preferences = yield* updatePreferences
        .run({ appearance: { look: "crisp", palette: "tide", mode: "dark" } })
        .pipe(run)

      yield* revokeApiToken.run({ tokenId: created.token.id }).pipe(run)
      const again = yield* revokeApiToken.run({ tokenId: created.token.id }).pipe(run, Effect.flip)

      assert.strictEqual(preferences.appearance.palette, "tide")
      assert.strictEqual(again._tag, "ApiTokenNotFound")
    }).pipe(Effect.provide(TestServices))
  )
})
