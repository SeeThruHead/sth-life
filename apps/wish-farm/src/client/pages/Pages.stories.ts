import type { Meta, StoryObj } from "@storybook/html-vite"
import { Option } from "effect"
import { expect, waitFor, within } from "storybook/test"
import * as Settings from "./settings/update.ts"
import * as PlanUi from "./plan/update.ts"
import { IncomeId, LumpSumId, WishId } from "../../kernel/Ids.ts"
import { IncomeName, LumpSumName } from "../../domains/plan/Income.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { Priority, WishName } from "../../domains/plan/Wish.ts"
import * as Sample from "../sample/sample.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../stories/programs.ts"
import * as AppMessages from "../app/messages.ts"
import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"

const meta: Meta = { title: "Pages", parameters: { layout: "centered" } }

export default meta

type Context = { readonly globals: Globals }

const calendarView = { ...PlanUi.initial, view: "calendar" as const }

const together = async (canvasElement: HTMLElement): Promise<void> => {
  const shared = await within(canvasElement).findByRole("region", { name: "Plan" })
  const calendar = paneOf(canvasElement, "Calendar")
  shared.scrollTo({ top: 600 })
  await waitFor(() => expect(shared.scrollTop).toBeGreaterThan(0))
  await expect(calendar.scrollTop).toBe(0)
}

const paneOf = (element: HTMLElement, name: string): HTMLElement => within(element).getByRole("region", { name })

const scrollerOf = (element: HTMLElement): HTMLElement => {
  const parent = element.parentElement

  if (parent === null) throw new Error("nothing scrolls this")
  const overflow = getComputedStyle(parent).overflowY

  if (["auto", "scroll"].includes(overflow) && parent.scrollHeight > parent.clientHeight) return parent

  return scrollerOf(parent)
}

const scrolls = async (element: HTMLElement): Promise<HTMLElement> => {
  const scroller = scrollerOf(element)
  scroller.scrollTo({ top: 800 })
  await waitFor(() => expect(scroller.scrollTop).toBeGreaterThan(0))

  return scroller
}

const stillOnTop = async (canvasElement: HTMLElement, scroller: HTMLElement): Promise<void> => {
  const tabs = within(canvasElement).getByRole("group", { name: "Plan view" })
  await expect(tabs.getBoundingClientRect().top).toBeGreaterThanOrEqual(scroller.getBoundingClientRect().top)
}

const entryOn = async (canvasElement: HTMLElement, day: string): Promise<HTMLElement> => {
  await within(canvasElement).findByRole("list", { name: "Wish Farm timeline" })
  const found = canvasElement.querySelector(`[data-day="${day}"]`)

  if (!(found instanceof HTMLElement)) throw new Error(`no timeline entry on ${day}`)

  return found
}

export const Plan: StoryObj = {
  name: "iPhone, timeline",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals)),
  play: async ({ canvas, canvasElement }) => {
    const timeline = await canvas.findByRole("list", { name: "Wish Farm timeline" })
    await expect(within(timeline).getAllByRole("listitem")[0]).toHaveTextContent("From cash on hand")
    const payday = await entryOn(canvasElement, "2026-10-30")
    await expect(payday).toHaveTextContent("+$7,312.73")
    await expect(payday).toHaveTextContent("Expenses before the next payday−$4,741")
    await expect(payday).toHaveTextContent("$2,108.69→Savings 2026$4,108.69 of $11,000")
    await expect(timeline).not.toHaveTextContent("Rent")
    await expect(await entryOn(canvasElement, "2026-11-13")).toHaveTextContent("Full 🎉")
    await scrolls(timeline)
    await expect(timeline).toHaveTextContent("Consumer proposal ends+$245 a month to your Wish Farm from here on")
  }
}

export const PlanCashOnly: StoryObj = {
  name: "iPhone, timeline with no pay planned",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "iphone", Sample.cashOnly),
  play: async ({ canvas }) => {
    const timeline = await canvas.findByRole("list", { name: "Wish Farm timeline" })
    await expect(timeline).not.toHaveTextContent("Expenses before the next payday")
    await expect(canvas.getByRole("heading", { name: "Next in line" })).toBeVisible()
    await expect(timeline).toHaveTextContent("From cash on hand")
    await expect(canvas.getByText("After next month's bills, money you add fills these from the top")).toBeVisible()
    await expect(canvas.getByText(/^1\. /)).toBeVisible()
    await expect(canvas.getAllByText(/ to go$/).length).toBeGreaterThan(0)
  }
}

export const PlanNothingOnHand: StoryObj = {
  name: "iPhone, nothing on hand and no pay planned",
  render: (_args, { globals }: Context) =>
    Programs.plan(appearanceOf(globals), "iphone", { ...Sample.cashOnly, cash: null }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Next in line" })).toBeVisible()
    await expect(canvas.queryByRole("list", { name: "Wish Farm timeline" })).toBeNull()
  }
}

export const PlanAveragePay: StoryObj = {
  name: "iPhone, timeline planned from average pay",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "iphone", Sample.averagePay),
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByRole("list", { name: "Wish Farm timeline" })
    await expect(await entryOn(canvasElement, "2026-10-30")).toHaveTextContent("Tips (average)+$1,900")
    await expect(canvas.queryByRole("heading", { name: "Next in line" })).toBeNull()
  }
}

export const PlanPurchases: StoryObj = {
  name: "iPhone, timeline with purchases tagged #wf",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "iphone", Sample.withPurchases),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Tagged in YNAB, not matched")).toBeVisible()
    await expect(canvas.getByText("Thu 22 Oct, $80")).toBeVisible()
    const which = canvas.getByLabelText("Which wish was Gift #wf for?")
    await expect(which).toHaveDisplayValue("Which wish?")
    await userEvent.selectOptions(which, "Tablet")
    await expect(canvas.getByText("Bought early")).toBeVisible()
    await expect(canvas.getByText("Bought Tue 20 Oct from Discretionary, $1,400 left to put back")).toBeVisible()
    await expect(canvas.getByText("Bought Wed 21 Oct from its own savings")).toBeVisible()
  }
}

export const PlanCalendarPhone: StoryObj = {
  name: "iPhone, calendar",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "iphone", Sample.plan, calendarView),
  play: async ({ canvas, userEvent }) => {
    const october = await canvas.findByRole("group", { name: "October 2026" })
    await expect(within(october).getAllByText("Pay")[0]).toBeVisible()
    await expect(canvas.getByRole("group", { name: "November 2026" })).not.toHaveTextContent("Rent")
    await expect(canvas.getByRole("region", { name: "November 2026" })).toHaveTextContent("In $14,625.46")
    await scrolls(october)
    await userEvent.click(canvas.getByRole("button", { name: /^Fri 30 Oct/ }))
    const sheet = await canvas.findByRole("complementary", { name: "Chosen day" })
    await expect(sheet).toHaveTextContent("+$7,312.73")
    await userEvent.click(canvas.getByRole("button", { name: /^Mon 5 Oct/ }))
    await waitFor(() =>
      expect(canvas.getByRole("complementary", { name: "Chosen day" })).toHaveTextContent(
        "Nothing happens for your wishes this day."
      )
    )
    await userEvent.click(
      within(canvas.getByRole("complementary", { name: "Chosen day" })).getByRole("button", { name: "Close" })
    )
    await waitFor(() => expect(canvas.queryByRole("complementary", { name: "Chosen day" })).toBeNull())
  }
}

export const PlanDuoClosed: StoryObj = {
  name: "iPhone Duo, closed, calendar",
  render: (_args, { globals }: Context) =>
    Programs.plan(appearanceOf(globals), "duo-closed", Sample.plan, calendarView),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("group", { name: "October 2026" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Timeline" })).toBeVisible()
  }
}

export const PlanDuoOpen: StoryObj = {
  name: "iPhone Duo, open, calendar",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "duo-open", Sample.plan, calendarView),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("group", { name: "October 2026" })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Overview" })).toBeNull()
    const timeline = paneOf(canvasElement, "Timeline")
    await userEvent.click(canvas.getByRole("button", { name: /^Fri 1 Jan 2027/ }))
    await waitFor(() => expect(timeline.scrollTop).toBeGreaterThan(0))
    await userEvent.click(canvas.getByRole("button", { name: "Scroll together" }))
    await waitFor(() =>
      expect(canvas.getByRole("button", { name: "Scroll together" })).toHaveAttribute("aria-pressed", "true")
    )
    await together(canvasElement)
  }
}

export const PlanGalaxyClosed: StoryObj = {
  name: "Galaxy Z Fold, closed, calendar",
  render: (_args, { globals }: Context) =>
    Programs.plan(appearanceOf(globals), "galaxy-closed", Sample.plan, calendarView),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("group", { name: "October 2026" })).toBeVisible()
  }
}

export const PlanDuoOpenTimeline: StoryObj = {
  name: "iPhone Duo, open, timeline",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "duo-open"),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("list", { name: "Wish Farm timeline" })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Scroll together" })).toBeNull()
  }
}

export const PlanGalaxyOpen: StoryObj = {
  name: "Galaxy Z Fold, open, timeline",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "galaxy-open"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("list", { name: "Wish Farm timeline" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Calendar" }))
    await expect(await canvas.findByRole("region", { name: "Calendar" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Scroll together" })).toHaveAttribute("aria-pressed", "false")
  }
}

export const PlanTablet: StoryObj = {
  name: "Tablet Pro, calendar",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "tablet", Sample.plan, calendarView),
  play: async ({ canvas }) => {
    const october = await canvas.findByRole("group", { name: "October 2026" })
    await expect(within(october).getByText("+$7,313")).toBeVisible()
    await scrolls(october)
    await scrolls(canvas.getByRole("list", { name: "Wish Farm timeline" }))
  }
}

export const PlanTabletTimeline: StoryObj = {
  name: "Tablet Pro, timeline",
  render: (_args, { globals }: Context) =>
    Programs.plan(appearanceOf(globals), "tablet", Sample.plan, { ...PlanUi.initial, view: "overview" }),
  play: async ({ canvas, canvasElement }) => {
    const timeline = await canvas.findByRole("list", { name: "Wish Farm timeline" })
    await expect(timeline).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Timeline" })).toHaveAttribute("aria-pressed", "true")
    await stillOnTop(canvasElement, await scrolls(timeline))
  }
}

export const PlanTooBig: StoryObj = {
  name: "iPhone, a wish too big for the next three years",
  render: (_args, { globals }: Context) =>
    Programs.plan(appearanceOf(globals), "iphone", {
      ...Sample.plan,
      wishes: [
        ...Sample.plan.wishes,
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000099"),
          name: WishName.make("A house, cash"),
          cost: { _tag: "Fixed", amount: dollars(900000) },
          priority: Priority.make(99),
          after: []
        }
      ]
    }),
  play: async ({ canvas }) => {
    const heading = await canvas.findByRole("heading", { name: "Not in the next three years" })
    await expect(heading).toBeVisible()
    await expect(heading.closest("section")).toHaveTextContent("A house, cash")
  }
}

export const PlanCrowded: StoryObj = {
  name: "iPhone, a bonus on payday and a deadline missed",
  render: (_args, { globals }: Context) =>
    Programs.plan(appearanceOf(globals), "iphone", {
      ...Sample.plan,
      lumpSums: [
        ...Sample.plan.lumpSums,
        {
          id: LumpSumId.make("01900000-0000-7000-8000-c00000000099"),
          name: LumpSumName.make("Bonus"),
          amount: dollars(500),
          day: Day.make("2026-10-30")
        }
      ],
      wishes: [
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000099"),
          name: WishName.make("Boat"),
          cost: { _tag: "Fixed", amount: dollars(20000) },
          priority: Priority.make(1),
          deadline: Day.make("2026-11-13"),
          after: []
        },
        {
          id: WishId.make("01900000-0000-7000-8000-a00000000098"),
          name: WishName.make("Someday"),
          cost: { _tag: "Fixed", amount: dollars(100) },
          priority: Priority.make(2),
          after: [WishId.make("01900000-0000-7000-8000-a00000000097")]
        }
      ]
    }),
  play: async ({ canvas, canvasElement }) => {
    const payday = await entryOn(canvasElement, "2026-10-30")
    await expect(payday).toHaveTextContent("Money in")
    await expect(payday).toHaveTextContent("Bonus+$500")
    const timeline = canvas.getByRole("list", { name: "Wish Farm timeline" })
    await expect(timeline).toHaveTextContent("BoatWon't be ready by its deadline")
    await expect(timeline).toHaveTextContent("Nothing left over for wishes this time")
  }
}

export const PlanEmpty: StoryObj = {
  name: "iPhone, new account",
  render: (_args, { globals }: Context) => Programs.plan(appearanceOf(globals), "iphone", Sample.emptyPlan),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Nothing planned yet")).toBeVisible()
    await expect(canvas.queryByRole("group", { name: "Plan view" })).toBeNull()
  }
}

export const SettingsPage: StoryObj = {
  name: "Settings",
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Settings" })).toBeVisible()
    await expect(canvas.getByText("Claude Code")).toBeVisible()
    await expect(canvas.getByText("Signed in as shane")).toBeVisible()
    await expect(canvas.getByText("America/Toronto")).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Create token" }))
    await expect(await canvas.findByText("Name the token after the agent that will use it")).toBeVisible()
    await expect(canvas.getByRole("textbox", { name: "Token name" })).toHaveAttribute("aria-invalid", "true")

    await userEvent.type(canvas.getByRole("textbox", { name: "Token name" }), "Codex")
    await waitFor(() => expect(canvas.queryByText("Name the token after the agent that will use it")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Create token" }))
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Token name" })).toHaveValue(""))
  }
}

export const SettingsConnectYnab: StoryObj = {
  name: "Settings, connecting YNAB",
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Connect YNAB")).toBeVisible()
    const token = canvas.getByLabelText("YNAB token")
    await expect(token).toHaveAttribute("type", "password")

    await userEvent.click(canvas.getByRole("button", { name: "Connect" }))
    await expect(await canvas.findByText("Paste your YNAB token")).toBeVisible()
    await userEvent.type(token, "ynab-123")
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }))
    await waitFor(() => expect(canvas.getByLabelText("YNAB token")).toHaveValue(""))
  }
}

export const SettingsAdminRestore: StoryObj = {
  name: "Settings, an admin confirming a whole-app restore",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", {
      ...Settings.initial,
      admin: { _tag: "Confirming", file: "{}", summary: { tables: 9, rows: 240 } }
    }),
  play: async ({ canvas, userEvent }) => {
    await expect(
      await canvas.findByText(
        "This backup has 9 tables and 240 rows. Restoring replaces everything in Wish Farm, for everyone, and signs everyone out. Restore it?"
      )
    ).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await expect(await canvas.findByRole("button", { name: "Back up now" })).toBeVisible()
  }
}

export const SettingsYnabConnected: StoryObj = {
  name: "Settings, YNAB connected",
  render: (_args, { globals }: Context) => {
    const appearance = appearanceOf(globals)

    return Programs.settings(
      appearance,
      "phone",
      {
        ...Settings.initial,
        budgetReport: Option.some("Pulled 2 incomes and 31 expenses from YNAB."),
        budgetTargets: [
          "Sample Wish: set its target to $450.00 by Fri 13 Nov (it has none)",
          "In Wish Farm but not in the plan: kayak - 1200, Drone"
        ]
      },
      {
        ...Sample.data(appearance),
        budget: {
          source: "ynab",
          planName: "PAYEE",
          connectedAt: "2026-10-24T05:10:00.000Z",
          keepInStep: false,
          lastSync: null
        }
      }
    )
  },
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("YNAB: PAYEE")).toBeVisible()
    await expect(canvas.getByText("Connected 2026-10-24")).toBeVisible()
    await expect(canvas.getByText("Pulled 2 incomes and 31 expenses from YNAB.")).toBeVisible()
    await expect(canvas.getByText("Wish Farm targets to set in YNAB")).toBeVisible()
    await expect(canvas.getByText("Sample Wish: set its target to $450.00 by Fri 13 Nov (it has none)")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Use YNAB colours" }))
    await userEvent.click(canvas.getByRole("button", { name: "Refresh" }))
    await userEvent.click(canvas.getByRole("button", { name: "Disconnect" }))
  }
}

export const SettingsYnabColours: StoryObj = {
  name: "Settings, YNAB connected in YNAB colours",
  render: (_args, { globals }: Context) => {
    const appearance = { ...appearanceOf(globals), palette: "ynab" as const }
    const data = Sample.data(appearance)

    return Programs.settings(appearance, "phone", Settings.initial, {
      ...data,
      budget: {
        source: "ynab",
        planName: "PAYEE",
        connectedAt: "2026-10-24T05:10:00.000Z",
        keepInStep: false,
        lastSync: null
      }
    })
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("YNAB: PAYEE")).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Use YNAB colours" })).toBeNull()
  }
}

export const SettingsWithSecret: StoryObj = {
  name: "Settings, token just created",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", {
      ...Settings.initial,
      secret: Option.some("wf_secret_example")
    }),
  play: async ({ canvas, userEvent }) => {
    const box = await canvas.findByRole("status")
    await expect(box).toHaveTextContent("Copy this now. It won't be shown again.")
    await expect(box).toHaveTextContent(
      'claude mcp add --transport http wish-farm https://wish-farm.example/mcp --header "Authorization: Bearer wf_secret_example"'
    )

    await userEvent.click(canvas.getByRole("button", { name: "Done" }))
    await waitFor(() => expect(canvas.queryByRole("status")).toBeNull())
  }
}

export const SignIn: StoryObj = {
  name: "Sign in",
  render: (_args, { globals }: Context) => Programs.auth(appearanceOf(globals), "login", null),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Wish Farm" })).toBeVisible()
    await expect(canvas.queryByRole("textbox", { name: "Your name" })).toBeNull()

    await userEvent.click(canvas.getByRole("button", { name: "Continue" }))
    await expect(await canvas.findByText("Enter a username")).toBeVisible()
    await expect(canvas.getByText("Enter a password")).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Sign up" }))
    const name = await canvas.findByRole("textbox", { name: "Your name" })
    await userEvent.type(name, "Shane")
    await userEvent.tab()
    await userEvent.type(canvas.getByRole("textbox", { name: "Username" }), "shane")
    await userEvent.tab()
    await userEvent.type(canvas.getByLabelText("Password"), "correct horse")
    await userEvent.tab()
    await waitFor(() => expect(canvas.queryByText("Enter a username")).toBeNull())
    await expect(canvas.queryByText("Enter a password")).toBeNull()
    await expect(canvas.queryByText("Enter your name")).toBeNull()
  }
}

export const SignUpError: StoryObj = {
  name: "Sign up, username taken",
  render: (_args, { globals }: Context) =>
    Programs.auth(appearanceOf(globals), "signup", "The username shane is already taken"),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("The username shane is already taken")).toBeVisible()
    await expect(canvas.getByRole("textbox", { name: "Your name" })).toBeVisible()
  }
}

export const DeskSettings: StoryObj = {
  name: "Desktop settings",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "wide"),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Settings" })).toBeVisible()
    await expect(canvas.getByRole("group", { name: "Palette" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Log out" })).toBeVisible()
  }
}

const travelling = [AppMessages.Message.TravelRead({ travelling: true })]

const travelBannerShown: StoryObj["play"] = async ({ canvas, userEvent }) => {
  await expect(await canvas.findByRole("heading", { name: "Plan" })).toBeVisible()
  const bar = await canvas.findByRole("region", { name: /^Time travel: it's \w+day, \w+ \d+, \d{4}$/ })
  await userEvent.click(within(bar).getByRole("button", { name: /Change date/ }))
  await expect(await within(bar).findByRole("button", { name: "A week" })).toBeVisible()
  await expect(await within(bar).findByLabelText("Travel to a date")).toBeVisible()
}

export const PhoneAppTravelling: StoryObj = {
  name: "App on a phone, time travelling",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390, false, travelling),
  play: travelBannerShown
}

export const DesktopAppTravelling: StoryObj = {
  name: "App on a desktop, time travelling",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 1400, false, travelling),
  play: travelBannerShown
}

export const PhoneApp: StoryObj = {
  name: "App on a phone",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Plan" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Plan" })).toHaveAttribute("aria-current", "page")
    await scrolls(canvas.getByRole("list", { name: "Wish Farm timeline" }))
    await userEvent.click(canvas.getByRole("button", { name: "Calendar" }))
    await scrolls(await canvas.findByRole("group", { name: "October 2026" }))

    await userEvent.click(canvas.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("heading", { name: "Settings" })).toBeVisible()
    await scrolls(canvas.getByRole("group", { name: "Palette" }))
    await expect(canvas.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page")
  }
}

export const DeskApp: StoryObj = {
  name: "App on a desktop",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 1400),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByText("Wish Farm")).toBeVisible()
    await expect(canvas.getByRole("heading", { name: "Plan" })).toBeVisible()
    await stillOnTop(canvasElement, await scrolls(canvas.getByRole("list", { name: "Wish Farm timeline" })))
    await userEvent.click(canvas.getByRole("button", { name: "Calendar" }))
    await scrolls(await canvas.findByRole("group", { name: "October 2026" }))
    await scrolls(canvas.getByRole("list", { name: "Wish Farm timeline" }))

    await userEvent.click(canvas.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("group", { name: "Palette" })).toBeVisible()
    await scrolls(canvas.getByRole("group", { name: "Palette" }))
    await expect(canvas.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page")
    await expect(canvas.getByRole("button", { name: "Plan" })).toHaveAttribute("aria-current", "false")
  }
}

export const PocketIdSignIn: StoryObj = {
  name: "Sign in with Pocket ID",
  render: (_args, { globals }: Context) => Programs.auth(appearanceOf(globals), "login", null, true),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("link", { name: "Sign in with Pocket ID" })).toHaveAttribute(
      "href",
      "/auth/oidc/login"
    )
    await expect(canvas.queryByRole("textbox", { name: "Username" })).toBeNull()
  }
}

export const PocketIdSettings: StoryObj = {
  name: "Settings, signed in with Pocket ID",
  render: (_args, { globals }: Context) => {
    const sample = Sample.data(appearanceOf(globals))

    return Programs.settings(appearanceOf(globals), "phone", Settings.initial, {
      ...sample,
      profile: { ...sample.profile, profile: { ...sample.profile.profile, username: null } }
    })
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Signed in")).toBeVisible()
    await expect(canvas.queryByText(/Signed in as/)).toBeNull()
  }
}

const withPay = {
  ...Sample.plan,
  incomes: [
    {
      id: IncomeId.make("01900000-0000-7000-8000-b00000000001"),
      name: IncomeName.make("Employer pay"),
      cadence: { _tag: "SemiMonthly" as const },
      landing: "dayBefore" as const,
      amounts: [{ from: Day.make("2026-10-16"), amount: dollars(7312.73) }] as const,
      startsOn: Day.make("2026-10-16"),
      budgetId: "s-pay"
    }
  ]
}

export const Setup: StoryObj = {
  name: "Setup",
  render: (_args, { globals }: Context) => Programs.setup(appearanceOf(globals), withPay),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("$7,312.73 twice a month, the day before, from YNAB")).toBeVisible()
    await expect(canvas.getByText("$3,000 on hand, never below $1,000")).toBeVisible()
    await userEvent.click(canvas.getAllByRole("button", { name: "Edit" })[0] ?? canvas.getByRole("dialog"))
    await expect(await canvas.findByRole("dialog")).toBeVisible()
    await expect(canvas.getByLabelText("Never go below")).toHaveValue("1000.00")
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.queryByRole("dialog")).toBeNull())
    await userEvent.click(canvas.getAllByRole("button", { name: "Add" })[0] ?? canvas.getByRole("dialog"))
    await userEvent.click(await canvas.findByRole("button", { name: "Save" }))
    await expect(await canvas.findByText("Enter an amount")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Twice a month" }))
    await waitFor(() => expect(canvas.queryByLabelText("Next on")).toBeNull())
    await userEvent.click(canvas.getByRole("switch", { name: "Lands the business day before" }))
    await waitFor(() => expect(canvas.getByRole("switch", { name: "Lands the business day before" })).toBeChecked())
    await expect(canvas.queryByRole("button", { name: "Remove" })).toBeNull()
  }
}

export const SetupAveragePay: StoryObj = {
  name: "Setup, adding pay that's an average",
  render: (_args, { globals }: Context) => Programs.setup(appearanceOf(globals), Sample.averagePay, "setup-average"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("About $1,900 every week from Fri 30 Oct")).toBeVisible()
    await userEvent.click(canvas.getAllByRole("button", { name: "Edit" })[1] ?? canvas.getByRole("dialog"))
    await expect(await canvas.findByRole("dialog")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Every week" })).toHaveAttribute("aria-pressed", "true")
    await expect(canvas.getByRole("switch", { name: "The amount is an average (tips, shifts)" })).toBeChecked()
  }
}

export const SetupDebt: StoryObj = {
  name: "Setup, editing a debt",
  render: (_args, { globals }: Context) => Programs.setup(appearanceOf(globals), Sample.plan, "setup-debt"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("$229 every 2 weeks from Fri 30 Oct, $12,749 left")).toBeVisible()
    await userEvent.click(canvas.getAllByRole("button", { name: "Edit" })[3] ?? canvas.getByRole("dialog"))
    await expect(await canvas.findByLabelText("Balance left")).toHaveValue("12749.00")
    await userEvent.click(canvas.getByRole("button", { name: "Spread over the year" }))
    await expect(await canvas.findByLabelText("Amount a year")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Bill" }))
    await waitFor(() => expect(canvas.queryByLabelText("Balance left")).toBeNull())
    await expect(canvas.getByRole("button", { name: "Remove" })).toBeVisible()
  }
}

export const SetupSpentFrom: StoryObj = {
  name: "Setup, fun money spent from a YNAB category",
  render: (_args, { globals }: Context) =>
    Programs.setup(appearanceOf(globals), Sample.plan, "setup-spent-from", [
      { categoryId: "c-fun", name: "Discretionary" },
      { categoryId: "c-food", name: "Groceries" }
    ]),
  play: async ({ canvas, userEvent }) => {
    const adds = await canvas.findAllByRole("button", { name: "Add" })
    await userEvent.click(adds[1] ?? canvas.getByRole("dialog"))
    const spentFrom = await canvas.findByLabelText("Spent from in YNAB")
    await expect(spentFrom).toHaveDisplayValue("Not linked")
    await userEvent.selectOptions(spentFrom, "Discretionary")
    await expect(canvas.getByLabelText("Spent from in YNAB")).toHaveDisplayValue("Discretionary")
    await expect(canvas.getByText(/sets this category's target/)).toBeVisible()
  }
}

export const SetupWish: StoryObj = {
  name: "Setup, editing a wish",
  render: (_args, { globals }: Context) => Programs.setup(appearanceOf(globals), Sample.plan, "setup-wish"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Pays off Car")).toBeVisible()
    await userEvent.click(canvas.getAllByRole("button", { name: "Down" })[0] ?? canvas.getByRole("dialog"))
    const edits = canvas.getAllByRole("button", { name: "Edit" })
    await userEvent.click(edits[edits.length - 4] ?? canvas.getByRole("dialog"))
    await expect(await canvas.findByRole("button", { name: "Bought it" })).toBeVisible()
    await expect(canvas.queryByLabelText("Cost")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "An amount" }))
    await expect(await canvas.findByLabelText("Cost")).toBeVisible()
    await userEvent.click(canvas.getByRole("switch", { name: "Has a deadline" }))
    await expect(await canvas.findByLabelText("Deadline")).toBeVisible()
    await userEvent.click(canvas.getByRole("switch", { name: "Starts later" }))
    await expect(await canvas.findByLabelText("Starts on")).toBeVisible()
    await userEvent.type(canvas.getByLabelText("Name"), "!")
    await userEvent.tab()
  }
}

export const SetupEmpty: StoryObj = {
  name: "Setup, nothing yet",
  render: (_args, { globals }: Context) => Programs.setup(appearanceOf(globals), Sample.emptyPlan, "setup-empty"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Not counted yet")).toBeVisible()
    await userEvent.click(canvas.getAllByRole("button", { name: "Add" })[2] ?? canvas.getByRole("dialog"))
    await expect(await canvas.findByText("New wish")).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "An amount" })).toBeNull()
  }
}

const noAmountsIn = async (element: HTMLElement) => {
  await expect(element.innerText).not.toMatch(/\$\s?\d/)
  await expect(element.innerText).toContain("$•••")
}

export const PhoneAppDemoMode: StoryObj = {
  name: "App on a phone, Demo mode",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390, true),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Plan" })).toBeVisible()
    await noAmountsIn(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Calendar" }))
    await canvas.findByRole("group", { name: "October 2026" })
    await noAmountsIn(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("switch", { name: "Demo mode" })).toHaveAttribute("aria-checked", "true")
  }
}

export const DeskAppDemoMode: StoryObj = {
  name: "App on a desktop, Demo mode",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 1400, true),
  play: async ({ canvas, canvasElement, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Plan" })).toBeVisible()
    await noAmountsIn(canvasElement)
    await userEvent.click(canvas.getByRole("button", { name: "Calendar" }))
    await canvas.findByRole("group", { name: "October 2026" })
    await noAmountsIn(canvasElement)
  }
}

const rewardsLoaded = (unavailable: string | null) => [
  AppMessages.Message.RewardsLoaded({
    overview: {
      unavailable,
      rewards: [
        {
          id: RewardId.make("01900000-0000-7000-8000-000000000001"),
          habitId: "h-gym",
          habitName: "Gym",
          amount: Cents.make(10000),
          weeks: [{ week: Day.make("2026-10-25"), state: "waiting", amount: 10000, wishName: "Tablet", note: null }]
        },
        {
          id: RewardId.make("01900000-0000-7000-8000-000000000002"),
          habitId: "h-read",
          habitName: "Read",
          amount: Cents.make(5000),
          weeks: [{ week: Day.make("2026-10-18"), state: "saving", amount: 5000, wishName: "FHSA 2026", note: null }]
        }
      ]
    }
  })
]

export const HabitRewards: StoryObj = {
  name: "App, habit rewards on the timeline",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390, false, rewardsLoaded(null)),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Habit rewards")).toBeVisible()
    await expect(canvas.getByText("Gym, $100 a week")).toBeVisible()
    await expect(canvas.getByText("$100 held back from Tablet until the week ends")).toBeVisible()
    await expect(canvas.getByText("Last week wasn't perfect: $50 went to FHSA 2026")).toBeVisible()
  }
}

export const HabitRewardsDemoMode: StoryObj = {
  name: "App, habit rewards on the timeline, Demo mode",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390, true, rewardsLoaded(null)),
  play: async ({ canvas, canvasElement }) => {
    await canvas.findByText("Habit rewards")
    await noAmountsIn(canvasElement)
  }
}

export const HabitRewardsUnavailable: StoryObj = {
  name: "App, habit rewards unavailable",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 1400, false, rewardsLoaded("Rewards need Habits running alongside them.")),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Habit rewards are off")).toBeVisible()
    await expect(canvas.getByText("Rewards need Habits running alongside them.")).toBeVisible()
  }
}

export const SettingsDemoMode: StoryObj = {
  name: "Settings, Demo mode on",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", undefined, undefined, true),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("switch", { name: "Demo mode" })).toHaveAttribute("aria-checked", "true")
    await expect(canvas.getByText(/Hides every amount on screen in this browser/)).toBeVisible()
  }
}
