import { Option } from "effect"
import type { HtmlBuilder } from "foldkit/html"
import * as AppView from "../app/AppView.ts"
import * as AppMessages from "../app/messages.ts"
import * as AppModel from "../app/model.ts"
import * as AppUpdate from "../app/update.ts"
import * as AuthPage from "@sth-life/framework/client/signin/SignInPage.ts"
import * as AuthUpdate from "@sth-life/framework/client/signin/update.ts"
import * as PlanPage from "../pages/plan/PlanPage.ts"
import * as PlanProps from "../pages/plan/props.ts"
import * as PlanUi from "../pages/plan/update.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import * as SettingsUpdate from "../pages/settings/update.ts"
import * as SetupPage from "../pages/setup/SetupPage.ts"
import * as SetupProps from "../pages/setup/props.ts"
import type { BudgetCategoryView } from "../../features/budget/contract.ts"
import * as SetupUpdate from "../pages/setup/update.ts"
import * as Sample from "../sample/sample.ts"
import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import { mount, pageWidth } from "@sth-life/framework/client/stories/mount.ts"
import type { Device } from "@sth-life/framework/client/stories/mount.ts"

const id = (appearance: Appearance, name: string) =>
  `${name}-${appearance.look}-${appearance.palette}-${appearance.mode}`

export const plan = (appearance: Appearance, device: Device = "iphone", planned = Sample.plan, ui = PlanUi.initial) => {
  const forecast = Sample.forecastFor(planned)

  return mount<PlanUi.Model, PlanUi.Message>(
    {
      Model: PlanUi.Model,
      model: ui,
      update: (model, message) => {
        const next = PlanUi.update(model, message)

        return { model: next.model, commands: next.commands ?? [] }
      },
      view: (state, h) =>
        PlanPage.page(PlanProps.pagePropsFrom(planned, forecast, appearance.look, state, pageWidth(device)), h)
    },
    appearance,
    device,
    id(appearance, `plan-${device}-${planned.wishes.length}-${ui.view}`)
  )
}

export const settings = (
  appearance: Appearance,
  frame: "phone" | "wide",
  ui = SettingsUpdate.initial,
  data = Sample.data(appearance),
  demo = false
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
          SettingsProps.propsFrom(data, state, "https://wish-farm.example", demo),
          h
        )
    },
    appearance,
    frame === "phone" ? "phone" : "panel",
    id(appearance, `settings-${frame}${demo ? "-demo" : ""}`)
  )

const setupStep =
  (planned: typeof Sample.plan, categories: ReadonlyArray<BudgetCategoryView> | null) =>
  (model: SetupUpdate.Model, message: SetupUpdate.Message): SetupUpdate.Model => {
    const context = { plan: planned, today: planned.today, connected: categories !== null }
    const next = SetupUpdate.update(model, message, context)

    return next.outMessage?._tag === "LoadCategories"
      ? SetupUpdate.update(next.model, SetupUpdate.Message.GotCategories({ categories: categories ?? [] }), context)
          .model
      : next.model
  }

export const setup = (
  appearance: Appearance,
  planned = Sample.plan,
  name = "setup",
  categories: ReadonlyArray<BudgetCategoryView> | null = null
) =>
  mount<SetupUpdate.Model, SetupUpdate.Message>(
    {
      Model: SetupUpdate.Model,
      model: SetupUpdate.initial,
      update: (model, message) => ({ model: setupStep(planned, categories)(model, message) }),
      view: (state, h) => SetupPage.page({ ...SetupProps.propsFrom(planned, state), look: appearance.look }, h)
    },
    appearance,
    "phone",
    id(appearance, name)
  )

export const auth = (appearance: Appearance, mode: AuthUpdate.Mode, error: string | null, pocketId = false) =>
  mount<AuthUpdate.Model, AuthUpdate.Message>(
    {
      Model: AuthUpdate.Model,
      model: { ...AuthUpdate.initial, mode, failure: Option.fromNullishOr(error) },
      update: (model, message) => ({ model: AuthUpdate.update(model, message).model }),
      view: (ui, h: HtmlBuilder<AuthUpdate.Message>) =>
        AuthPage.page({ ui, look: appearance.look, pocketId, title: AppView.title }, h)
    },
    appearance,
    "phone",
    id(appearance, `auth-${mode}-${pocketId}`)
  )

export const app = (
  appearance: Appearance,
  width: number,
  demo = false,
  then: ReadonlyArray<AppMessages.Message> = []
) => {
  const loaded = [AppMessages.Message.Loaded({ data: Sample.data(appearance, Sample.plan) }), ...then].reduce(
    (model, message) => AppUpdate.update(model, message).model,
    AppModel.initial(width, "https://wish-farm.example", false, demo)
  )

  return mount<AppModel.Model, AppMessages.Message>(
    {
      Model: AppModel.Model,
      model: loaded,
      update: (model, message) => ({ model: AppUpdate.update(model, message).model }),
      view: (model, h) =>
        AppView.shown(
          model,
          model.travelling
            ? h.div([], [AppView.body(model, h), ...AppView.travelBanner(h, model)])
            : AppView.body(model, h)
        )
    },
    appearance,
    width >= AppModel.wideAt ? "wide" : "phone",
    id(appearance, `app-${width}${demo ? "-demo" : ""}${then.length > 0 ? "-then" : ""}`)
  )
}
