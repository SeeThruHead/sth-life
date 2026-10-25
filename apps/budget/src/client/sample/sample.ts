import { DateTime } from "effect"
import { defaultPreferences } from "@sth-life/framework/identity/Preferences.ts"
import { DisplayName, Username } from "@sth-life/framework/identity/Account.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { ApiTokenId, UserId } from "../../kernel/Ids.ts"
import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import type { Data } from "../app/model.ts"

export const data = (appearance: Appearance = defaultPreferences.appearance): Data => ({
  profile: {
    profile: {
      userId: UserId.make("01900000-0000-7000-8000-e00000000001"),
      displayName: DisplayName.make("Shane"),
      username: Username.make("shane"),
      preferences: { ...defaultPreferences, appearance }
    },
    tokens: [
      {
        id: ApiTokenId.make("01900000-0000-7000-8000-d00000000001"),
        name: ApiTokenName.make("Claude Code"),
        createdAt: DateTime.makeUnsafe("2026-10-01T12:00:00Z")
      }
    ]
  }
})
