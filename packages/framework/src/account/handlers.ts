import { Effect } from "effect"
import { Identity } from "../identity/Identity.ts"
import * as Handler from "../Handler.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import * as Transport from "../Transport.ts"
import {
  AccountApi,
  AccountTools,
  CreateApiToken,
  GetProfile,
  RevokeApiToken,
  TokenApi,
  UpdatePreferences
} from "./contract.ts"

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

export const TokenHandlers = TokenApi.toLayer({
  CreateApiToken: createApiToken.run,
  RevokeApiToken: revokeApiToken.run
})

export const AccountHandlers = AccountApi.toLayer({
  GetProfile: getProfile.run,
  UpdatePreferences: updatePreferences.run,
  CreateApiToken: createApiToken.run,
  RevokeApiToken: revokeApiToken.run
})

export const AccountToolHandlers = AccountTools.toLayer(
  Effect.all({ GetProfile: Transport.tool(getProfile), UpdatePreferences: Transport.tool(updatePreferences) })
)
