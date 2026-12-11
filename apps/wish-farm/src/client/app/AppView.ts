import { Option } from "effect"
import { maskAmounts } from "@sth-life/framework/client/Demo.ts"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Centered } from "@sth-life/framework/client/components/layout/Centered.ts"
import { DeskShell } from "../components/layout/DeskShell.ts"
import { Notice } from "@sth-life/framework/client/components/layout/Notice.ts"
import { TravelBanner } from "@sth-life/framework/client/components/layout/TravelBanner.ts"
import { addDays, longDay } from "@sth-life/kernel/Day.ts"
import { travelChoices } from "@sth-life/framework/TimeTravelContract.ts"
import { PhoneShell } from "../components/layout/PhoneShell.ts"
import { Themed } from "@sth-life/framework/client/components/layout/Themed.ts"
import * as SignInPage from "@sth-life/framework/client/signin/SignInPage.ts"
import * as PlanPage from "../pages/plan/PlanPage.ts"
import * as PlanProps from "../pages/plan/props.ts"
import * as SettingsPage from "../pages/settings/SettingsPage.ts"
import * as SetupPage from "../pages/setup/SetupPage.ts"
import * as SetupProps from "../pages/setup/props.ts"
import * as SettingsProps from "../pages/settings/props.ts"
import { defaultAppearance } from "@sth-life/framework/client/theme/themes.ts"
import { Message } from "./messages.ts"
import { isWide } from "./model.ts"
import { deskGroups, phoneTabs } from "./pages.ts"
import type { Model, Page, Ready } from "./model.ts"

export const title = "Wish Farm"

const settings = (h: HtmlBuilder<Message>, model: Model, session: Ready, wide: boolean): Html =>
  h.submodel({
    slotId: wide ? "settings-desk" : "settings",
    view: wide ? SettingsPage.deskView : SettingsPage.view,
    model: SettingsProps.propsFrom(session.data, session.ui.settings, model.origin, model.demo),
    toParentMessage: (message) => Message.GotSettings({ message })
  })

const plan = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html =>
  h.submodel({
    slotId: "plan",
    view: PlanPage.view,
    model: PlanProps.pagePropsFrom(
      session.data.plan,
      session.data.forecast,
      session.data.profile.profile.preferences.appearance.look,
      session.ui.plan,
      model.width,
      session.ui.rewards
    ),
    toParentMessage: (message) => Message.GotPlan({ message })
  })

const setup = (h: HtmlBuilder<Message>, session: Ready): Html =>
  h.submodel({
    slotId: "setup",
    view: SetupPage.view,
    model: {
      ...SetupProps.propsFrom(session.data.plan, session.ui.setup),
      look: session.data.profile.profile.preferences.appearance.look
    },
    toParentMessage: (message) => Message.GotSetup({ message })
  })

const current = (h: HtmlBuilder<Message>, model: Model, session: Ready, wide: boolean): Html => {
  if (session.page === "setup") return setup(h, session)

  return session.page === "settings" ? settings(h, model, session, wide) : plan(h, model, session)
}

const travelBar = (h: HtmlBuilder<Message>, model: Model, session: Ready) => {
  const today = session.data.plan.today

  return model.travelling
    ? {
        banner: TravelBanner(h, {
          day: longDay(today),
          open: model.travelOpen,
          choices: travelChoices(today),
          earliest: addDays(today, 1),
          onToggle: Message.ToggledTravel(),
          onChoose: (to) => Message.ChoseTravel({ to }),
          onPick: (text) => Message.PickedTravelDate({ text })
        })
      }
    : {}
}

const phone = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html =>
  PhoneShell(h, {
    tabs: phoneTabs,
    active: session.page,
    onChoose: (page: Page) => Message.Navigated({ page }),
    children: [current(h, model, session, false)],
    ...travelBar(h, model, session)
  })

const desk = (h: HtmlBuilder<Message>, model: Model, session: Ready): Html =>
  DeskShell(h, {
    brand: title,
    groups: deskGroups,
    active: session.page,
    onChoose: (page: Page) => Message.Navigated({ page }),
    flush: session.page === "plan",
    children: [current(h, model, session, true)],
    ...travelBar(h, model, session)
  })

const offlineNote = "You're offline. Changes are kept on this device and sent when you're back online."

const notice = (h: HtmlBuilder<Message>, model: Model): ReadonlyArray<Html> => [
  ...(model.offline ? [Notice(h, { text: offlineNote, onDismiss: Message.DismissedOffline() })] : []),
  ...Option.match(model.notice, {
    onNone: () => [],
    onSome: (text) => [Notice(h, { text, onDismiss: Message.DismissedNotice() })]
  })
]

export const body = (model: Model, h: HtmlBuilder<Message>): Html => {
  const session = model.session

  if (session._tag === "Loading") return Centered(h, { title, children: [] })

  if (session._tag === "SignedOut")
    return h.submodel({
      slotId: "auth",
      view: SignInPage.view,
      model: { ui: session.auth, look: defaultAppearance.look, pocketId: model.pocketId, title },
      toParentMessage: (message) => Message.GotAuth({ message })
    })

  return isWide(model) ? desk(h, model, session) : phone(h, model, session)
}

const appearanceOf = (model: Model) =>
  model.session._tag === "Ready" ? model.session.data.profile.profile.preferences.appearance : defaultAppearance

export const shown = (model: Model, html: Html): Html => (model.demo ? maskAmounts(html) : html)

export const view = (model: Model, h: HtmlBuilder<Message>): Html =>
  shown(model, Themed(h, { appearance: appearanceOf(model), children: [body(model, h), ...notice(h, model)] }))
