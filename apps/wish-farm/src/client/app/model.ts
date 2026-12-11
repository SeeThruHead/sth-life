import { Overview } from "@sth-life/rewards-contract/Rewards.ts"
import { Option, Schema } from "effect"
import { Connection } from "../../features/budget/contract.ts"
import { ProfileView } from "@sth-life/framework/account/contract.ts"
import { ForecastView, PlanView } from "../../features/plan/contract.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as PlanUi from "../pages/plan/update.ts"
import * as Settings from "../pages/settings/update.ts"
import * as Setup from "../pages/setup/update.ts"

export const wideAt = 960

export const Page = Schema.Literals(["plan", "setup", "settings"])

export type Page = typeof Page.Type

export const Data = Schema.Struct({
  profile: ProfileView,
  plan: PlanView,
  forecast: ForecastView,
  budget: Schema.NullOr(Connection)
})

export type Data = typeof Data.Type

export const Ui = Schema.Struct({
  plan: PlanUi.Model,
  setup: Setup.Model,
  settings: Settings.Model,
  rewards: Schema.NullOr(Overview)
})

export type Ui = typeof Ui.Type

export const initialUi: Ui = {
  plan: PlanUi.initial,
  setup: Setup.initial,
  settings: Settings.initial,
  rewards: null
}

export const Session = Schema.Union([
  Schema.TaggedStruct("Loading", {}),
  Schema.TaggedStruct("SignedOut", { auth: Auth.Model }),
  Schema.TaggedStruct("Ready", { data: Data, page: Page, ui: Ui })
])

export type Session = typeof Session.Type

export type Ready = Extract<Session, { readonly _tag: "Ready" }>

export const Model = Schema.Struct({
  width: Schema.Finite,
  origin: Schema.String,
  pocketId: Schema.Boolean,
  session: Session,
  notice: Schema.Option(Schema.String),
  offline: Schema.Boolean,
  demo: Schema.Boolean,
  travelling: Schema.Boolean,
  travelOpen: Schema.Boolean
})

export type Model = typeof Model.Type

export const isWide = (model: Model): boolean => model.width >= wideAt

export const initial = (width: number, origin: string, pocketId: boolean, demo = false): Model => ({
  demo,
  width,
  origin,
  pocketId,
  session: { _tag: "Loading" },
  notice: Option.none(),
  offline: false,
  travelling: false,
  travelOpen: false
})

export const ready = (data: Data): Ready => ({ _tag: "Ready", data, page: "plan", ui: initialUi })
