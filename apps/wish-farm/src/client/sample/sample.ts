import { DateTime } from "effect"
import { DisplayName, Username } from "../../domains/identity/Account.ts"
import { ApiTokenName } from "../../domains/identity/ApiToken.ts"
import { defaultPreferences } from "../../domains/identity/Preferences.ts"
import type { Appearance } from "../../domains/identity/Preferences.ts"
import { ApiTokenId, UserId } from "../../kernel/Ids.ts"
import type { Data } from "../app/model.ts"

const uuid = (prefix: string, index: number) =>
  `01900000-0000-7000-8000-${prefix}${String(index).padStart(12 - prefix.length, "0")}`

export const data = (appearance: Appearance = defaultPreferences.appearance): Data => ({
  profile: {
    profile: {
      userId: UserId.make(uuid("e", 1)),
      displayName: DisplayName.make("Shane"),
      username: Username.make("shane"),
      preferences: { ...defaultPreferences, appearance }
    },
    tokens: [
      {
        id: ApiTokenId.make(uuid("d", 1)),
        name: ApiTokenName.make("Claude Code"),
        createdAt: DateTime.makeUnsafe("2026-10-01T12:00:00Z")
      }
    ]
  }
})
