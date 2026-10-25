import { Option, Schema } from "effect"
import type { HtmlBuilder } from "foldkit/html"
import * as AppView from "../app/AppView.ts"
import * as AppMessages from "../app/messages.ts"
import * as AppModel from "../app/model.ts"
import * as AppUpdate from "../app/update.ts"
import * as AuthPage from "../pages/auth/AuthPage.ts"
import * as AuthUpdate from "../pages/auth/update.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import * as SettingsUpdate from "../pages/settings/update.ts"
import * as Sample from "../sample/sample.ts"
import * as SampleBudget from "../sample/budget.ts"
import * as BudgetPage from "../pages/budget/BudgetPage.ts"
import * as BudgetUi from "../pages/budget/update.ts"
import { CategoryGroup, added, renamed } from "../../domains/configuration/Category.ts"
import { BudgetMonth, assign } from "../../domains/transactions/BudgetMonth.ts"
import { CategoryId } from "../../kernel/Ids.ts"
import type { Appearance } from "@sth-life/framework/client/theme/themes.ts"
import { mount } from "@sth-life/framework/client/stories/mount.ts"

const id = (appearance: Appearance, name: string) =>
  `${name}-${appearance.look}-${appearance.palette}-${appearance.mode}`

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
          SettingsProps.propsFrom(data, state, "https://budget.example"),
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
    AppModel.initial(width, "https://budget.example", false),
    AppMessages.Message.Loaded({ data: Sample.data(appearance) })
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

const BudgetStory = Schema.Struct({ ui: BudgetUi.Model, groups: Schema.Array(CategoryGroup), month: BudgetMonth })
type BudgetStory = typeof BudgetStory.Type

const newCategoryId = (story: BudgetStory) =>
  CategoryId.make(
    `01900000-0000-7000-8000-${String(900000000000 + story.groups.flatMap((group) => group.categories).length)}`
  )

const applied = (story: BudgetStory, out: BudgetUi.OutMessage): BudgetStory =>
  BudgetUi.OutMessage.match(out, {
    Assign: ({ categoryId, amount }) => ({ ...story, month: assign(story.month, categoryId, amount) }),
    Rename: ({ categoryId, name }) => ({ ...story, groups: renamed(story.groups, categoryId, name) }),
    AddCategory: ({ groupId, name }) => ({
      ...story,
      groups: added(story.groups, groupId, { id: newCategoryId(story), name, hidden: false, note: "", target: null })
    })
  })

const budgetStep = (story: BudgetStory, message: BudgetUi.Message): BudgetStory => {
  const next = BudgetUi.update(story.ui, message, story)
  const moved = { ...story, ui: next.model }

  return next.outMessage === undefined ? moved : applied(moved, next.outMessage)
}

export const budgetTable = (
  appearance: Appearance,
  name: string,
  groups = SampleBudget.groups,
  month = SampleBudget.february,
  ui = BudgetUi.initial
) =>
  mount<BudgetStory, BudgetUi.Message>(
    {
      Model: BudgetStory,
      model: { ui, groups, month },
      update: (story, message) => ({ model: budgetStep(story, message) }),
      view: (story, h) => BudgetPage.table({ data: story, ui: story.ui }, h)
    },
    appearance,
    "panel",
    id(appearance, `budget-table-${name}`)
  )
