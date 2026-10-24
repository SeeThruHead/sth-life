import { Option } from "effect"
import type { HtmlBuilder } from "foldkit/html"
import * as AppView from "../app/AppView.ts"
import * as AppMessages from "../app/messages.ts"
import * as AppModel from "../app/model.ts"
import * as AppUpdate from "../app/update.ts"
import * as AuthPage from "../pages/auth/AuthPage.ts"
import * as AuthUpdate from "../pages/auth/update.ts"
import * as PlanPage from "../pages/plan/PlanPage.ts"
import * as PlanProps from "../pages/plan/props.ts"
import * as PlanUi from "../pages/plan/update.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import * as SettingsUpdate from "../pages/settings/update.ts"
import * as Sample from "../sample/sample.ts"
import type { Appearance } from "../theme/themes.ts"
import { mount } from "./mount.ts"
import type { Frame } from "./mount.ts"

const id = (appearance: Appearance, name: string) =>
  `${name}-${appearance.look}-${appearance.palette}-${appearance.mode}`

const frameFor = (width: number): Frame => {
  if (width >= 1024) return "tablet"

  return width >= 600 ? "fold" : "phone"
}

export const plan = (appearance: Appearance, width = 390, planned = Sample.plan, ui = PlanUi.initial) => {
  const forecast = Sample.forecastFor(planned)

  return mount<PlanUi.Model, PlanUi.Message>(
    {
      Model: PlanUi.Model,
      model: ui,
      update: PlanUi.update,
      view: (state, h) => PlanPage.page(PlanProps.pagePropsFrom(planned, forecast, appearance.look, state, width), h)
    },
    appearance,
    frameFor(width),
    id(appearance, `plan-${width}-${planned.wishes.length}-${ui.view}`)
  )
}

export const settings = (
  appearance: Appearance,
  frame: "phone" | "wide",
  ui = SettingsUpdate.initial,
  data = Sample.data(appearance)
) =>
  mount<SettingsUpdate.Model, SettingsUpdate.Message>(
    {
      Model: SettingsUpdate.Model,
      model: ui,
      update: (model, message) => ({
        model: SettingsUpdate.update(model, message, data.profile.profile.preferences).model
      }),
      view: (state, h) =>
        (frame === "phone" ? SettingsPage.page : SettingsPage.deskPage)(
          SettingsProps.propsFrom(data, state, "https://wish-farm.example"),
          h
        )
    },
    appearance,
    frame === "phone" ? "phone" : "panel",
    id(appearance, `settings-${frame}`)
  )

export const auth = (appearance: Appearance, mode: AuthUpdate.Mode, error: string | null, pocketId = false) =>
  mount<AuthUpdate.Model, AuthUpdate.Message>(
    {
      Model: AuthUpdate.Model,
      model: { ...AuthUpdate.initial, mode, failure: Option.fromNullishOr(error) },
      update: (model, message) => ({ model: AuthUpdate.update(model, message).model }),
      view: (ui, h: HtmlBuilder<AuthUpdate.Message>) => AuthPage.page({ ui, look: appearance.look, pocketId }, h)
    },
    appearance,
    "phone",
    id(appearance, `auth-${mode}-${pocketId}`)
  )

export const app = (appearance: Appearance, width: number) => {
  const loaded = AppUpdate.update(
    AppModel.initial(width, "https://wish-farm.example", false),
    AppMessages.Message.Loaded({ data: Sample.data(appearance, Sample.plan) })
  ).model

  return mount<AppModel.Model, AppMessages.Message>(
    {
      Model: AppModel.Model,
      model: loaded,
      update: (model, message) => ({ model: AppUpdate.update(model, message).model }),
      view: AppView.body
    },
    appearance,
    width >= AppModel.wideAt ? "wide" : "phone",
    id(appearance, `app-${width}`)
  )
}
