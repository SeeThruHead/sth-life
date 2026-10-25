import { Effect } from "effect"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { changesReminders, combine, split } from "../../domains/settings/Preferences.ts"
import { Settings } from "../../domains/settings/Settings.ts"
import { Outbox } from "@sth-life/framework/Outbox.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "./contract.ts"

export const getProfile = Handler.make(
  GetProfile,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity
    const settings = yield* Settings

    const profile = yield* identity.profile(actor.userId)
    const own = yield* settings.of(actor.userId)
    const today = yield* identity.today(actor.userId)
    const tokens = input.withTokens === true ? yield* identity.listApiTokens(actor.userId) : []

    return { profile: { ...profile, preferences: combine(profile.preferences, own) }, today, tokens }
  })
)

export const updatePreferences = Handler.make(
  UpdatePreferences,
  Effect.fnUntraced(function* (patch) {
    const actor = yield* Actor
    const identity = yield* Identity
    const settings = yield* Settings
    const outbox = yield* Outbox
    const parts = split(patch)

    const core = yield* identity.updatePreferences(actor.userId, parts.core)
    const own = yield* settings.update(actor.userId, parts.settings)
    if (changesReminders(patch)) yield* outbox.enqueue(Settings.remindersChanged, { userId: actor.userId })

    return combine(core, own)
  })
)

export const createApiToken = Handler.make(
  CreateApiToken,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity

    return yield* identity.issueApiToken(actor.userId, input.name)
  })
)

export const revokeApiToken = Handler.make(
  RevokeApiToken,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity

    yield* identity.revokeApiToken(actor.userId, input.tokenId)
  })
)
