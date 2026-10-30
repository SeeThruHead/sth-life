import { Option, Schema } from "effect"
import { ProfileView } from "@sth-life/framework/account/contract.ts"
import * as Auth from "@sth-life/framework/client/signin/update.ts"
import * as Settings from "../pages/settings/update.ts"
import { YnabCopy } from "../../features/ynab/contract.ts"

export const wideAt = 960

export const Page = Schema.Literals(["budget", "settings"])
export type Page = typeof Page.Type

export const Data = Schema.Struct({ profile: ProfileView, ynab: YnabCopy })
export type Data = typeof Data.Type

export const Ui = Schema.Struct({ settings: Settings.Model })
export type Ui = typeof Ui.Type

export const initialUi: Ui = { settings: Settings.initial }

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
  demo: Schema.Boolean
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
  offline: false
})

export const ready = (data: Data): Ready => ({ _tag: "Ready", data, page: "budget", ui: initialUi })
