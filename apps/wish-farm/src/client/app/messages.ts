import { Overview } from "@sth-life/rewards-contract/Rewards.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { Schema } from "effect"
import { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import { Preferences } from "@sth-life/framework/identity/Preferences.ts"
import { defineMessageUnion } from "foldkit/message"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as PlanUi from "../pages/plan/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Setup from "../pages/setup/update.ts"
import { Data, Page } from "./model.ts"
import { Connection, Refreshed } from "../../features/budget/contract.ts"

export const Message = defineMessageUnion({
  Resized: { width: Schema.Finite },
  Loaded: { data: Data },
  SignedOut: {},
  Authenticated: {},
  Failed: { error: Schema.String },
  Hidden: {},
  Resumed: {},
  VersionChecked: {},
  TravelRead: { travelling: Schema.Boolean },
  ToggledTravel: {},
  ChoseTravel: { to: Day },
  PickedTravelDate: { text: Schema.String },
  Ticked: {},
  DemoModeChanged: { on: Schema.Boolean },
  TelemetryFlushed: {},
  DismissedNotice: {},
  Navigated: { page: Page },
  GotAuth: { message: Auth.Message },
  GotPlan: { message: PlanUi.Message },
  GotSetup: { message: Setup.Message },
  GotSettings: { message: Settings.Message },
  RewardsLoaded: { overview: Schema.NullOr(Overview) },
  PlanChanged: {},
  ConnectionChanged: { online: Schema.Boolean },
  DismissedOffline: {},
  PreferencesSaved: { preferences: Preferences },
  TokenCreated: { secret: Schema.String, token: ApiTokenSummary },
  TokenRevoked: { tokenId: Schema.String },
  BudgetConnected: { connection: Connection, refreshed: Refreshed },
  BudgetRefreshed: { refreshed: Refreshed },
  BudgetDisconnected: {}
})

export type Message = typeof Message.Type
