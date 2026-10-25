import { Effect } from "effect"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { CreateApiToken, GetProfile, RevokeApiToken, UpdatePreferences } from "./contract.ts"

export const getProfile = Handler.make(
  GetProfile,
  Effect.fnUntraced(function* (input) {
    const actor = yield* Actor
    const identity = yield* Identity

    const profile = yield* identity.profile(actor.userId)
    const tokens = input.withTokens === true ? yield* identity.listApiTokens(actor.userId) : []

    return { profile, tokens }
  })
)

export const updatePreferences = Handler.make(
  UpdatePreferences,
  Effect.fnUntraced(function* (patch) {
    const actor = yield* Actor
    const identity = yield* Identity

    return yield* identity.updatePreferences(actor.userId, patch)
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
