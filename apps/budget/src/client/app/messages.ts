import { Schema } from "effect"
import { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { defineMessageUnion } from "foldkit/message"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { YnabCopy } from "../../features/ynab/contract.ts"
import { Data, Page } from "./model.ts"

export const Message = defineMessageUnion({
  Resized: { width: Schema.Finite },
  Loaded: { data: Data },
  SignedOut: {},
  Authenticated: {},
  Failed: { error: Schema.String },
  Hidden: {},
  Resumed: {},
  VersionChecked: {},
  DemoModeChanged: { on: Schema.Boolean },
  TelemetryFlushed: {},
  DismissedNotice: {},
  Navigated: { page: Page },
  GotAuth: { message: Auth.Message },
  GotSettings: { message: Settings.Message },
  ConnectionChanged: { online: Schema.Boolean },
  DismissedOffline: {},
  PreferencesSaved: { preferences: Preferences },
  TokenCreated: { secret: Schema.String, token: ApiTokenSummary },
  TokenRevoked: { tokenId: Schema.String },
  YnabLoaded: { ynab: YnabCopy }
})
export type Message = typeof Message.Type
