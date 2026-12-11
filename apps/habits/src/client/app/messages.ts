import { Schema } from "effect"
import { Category } from "@sth-life/habits-domain/catalogue/Category.ts"
import { Group } from "@sth-life/habits-domain/catalogue/Group.ts"
import { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { Board } from "@sth-life/habits-domain/dashboards/Board.ts"
import { ApiTokenSummary } from "@sth-life/framework/identity/ApiToken.ts"
import { Preferences } from "@sth-life/habits-domain/settings/Preferences.ts"
import { Overview } from "@sth-life/rewards-contract/Rewards.ts"
import { defineMessageUnion } from "foldkit/message"
import { BoardId, GroupId, HabitId } from "@sth-life/habits-domain/Ids.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Dashboard from "../pages/dashboard/update.ts"
import * as Habits from "../pages/habits/update.ts"
import * as Progress from "../pages/progress/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Today from "../pages/today/update.ts"
import { Data, Page } from "./model.ts"
import { Counts } from "../../features/log/contract.ts"
import { Catalogue } from "../../features/habits/contract.ts"

export const Message = defineMessageUnion({
  Resized: { width: Schema.Finite },
  Loaded: { data: Data },
  SignedOut: {},
  Authenticated: {},
  Failed: { error: Schema.String },
  Refused: { reason: Schema.String },
  RefusedChange: { reason: Schema.String },
  Hidden: {},
  Resumed: {},
  VersionChecked: {},
  Ticked: {},
  TelemetryFlushed: {},
  DismissedNotice: {},
  Navigated: { page: Page, board: Schema.NullOr(BoardId) },
  GotAuth: { message: Auth.Message },
  GotToday: { message: Today.Message },
  GotProgress: { message: Progress.Message },
  GotHabits: { message: Habits.Message },
  GotSettings: { message: Settings.Message },
  GotDashboard: { message: Dashboard.Message },
  RewardsLoaded: { overview: Schema.NullOr(Overview) },
  RewardsChanged: {},
  StoreChanged: { catalogue: Catalogue, counts: Counts, boards: Schema.Array(Board) },
  ConnectionChanged: { online: Schema.Boolean },
  LoadedOffline: { data: Data },
  DismissedOffline: {},
  HabitSaved: { habit: Habit },
  HabitArchived: { habitId: HabitId },
  CategoryCreated: { category: Category },
  GroupSaved: { group: Group },
  GroupRemoved: { groupId: GroupId },
  PreferencesSaved: { preferences: Preferences },
  TokenCreated: { secret: Schema.String, token: ApiTokenSummary },
  TokenRevoked: { tokenId: Schema.String },
  BoardSaved: { board: Board }
})

export type Message = typeof Message.Type
