import type { Meta, StoryObj } from "@storybook/html-vite"
import { Option } from "effect"
import { expect, within, waitFor } from "storybook/test"
import * as Settings from "./settings/update.ts"
import * as Sample from "../sample/sample.ts"
import * as SampleAccounts from "../sample/accounts.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../stories/programs.ts"
import { longDay } from "@sth-life/kernel/Day.ts"

const meta: Meta = { title: "Pages", parameters: { layout: "centered" } }

export default meta

type Context = { readonly globals: Globals }

export const SettingsPage: StoryObj = {
  name: "Settings",
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Settings" })).toBeVisible()
    await expect(canvas.getByText("Claude Code")).toBeVisible()
    await expect(canvas.getByText("Signed in as shane")).toBeVisible()
    await expect(canvas.getByText("America/Toronto")).toBeVisible()
    await expect(canvas.getByRole("switch", { name: "New transactions start cleared" })).toHaveAttribute(
      "aria-checked",
      "true"
    )

    await userEvent.click(canvas.getByRole("button", { name: "Create token" }))
    await expect(await canvas.findByText("Name the token after the agent that will use it")).toBeVisible()
    await expect(canvas.getByRole("textbox", { name: "Token name" })).toHaveAttribute("aria-invalid", "true")

    await userEvent.click(canvas.getByRole("textbox", { name: "Token name" }))
    await userEvent.paste("Codex")
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Token name" })).toHaveValue("Codex"))
    await waitFor(() => expect(canvas.queryByText("Name the token after the agent that will use it")).toBeNull())
    await userEvent.click(canvas.getByRole("button", { name: "Create token" }))
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Token name" })).toHaveValue(""))
  }
}

export const SettingsTravelling: StoryObj = {
  name: "Settings, time travelling",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", Settings.initial, Sample.data(appearanceOf(globals)), true),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText(`It's ${longDay(Sample.budget.today)} in this sandbox`)).toBeVisible()
    const week = await canvas.findByRole("button", { name: "A week" })
    await expect(canvas.getByRole("button", { name: "Next month" })).toBeVisible()
    await userEvent.click(week)
  }
}

const withKeys = (data: ReturnType<typeof Sample.data>, keys: Readonly<Record<string, ReadonlyArray<string>>>) => ({
  ...data,
  profile: {
    ...data.profile,
    profile: { ...data.profile.profile, preferences: { ...data.profile.profile.preferences, keys } }
  }
})

export const SettingsKeyboard: StoryObj = {
  name: "Settings, changing a keyboard shortcut",
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Keyboard" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Change keys for Undo" }))
    const field = await canvas.findByRole("textbox", { name: "Keys for Undo" })
    await expect(field).toHaveValue("Mod+z")
    await userEvent.clear(field)
    await userEvent.type(field, "Command+u")
    await userEvent.click(canvas.getByRole("button", { name: "Save" }))
    await expect(await canvas.findByText(/Write keys like Mod\+z or Ctrl\+a g w, with a comma/)).toBeVisible()
    await userEvent.clear(field)
    await userEvent.type(field, "Ctrl+u")
    await userEvent.click(canvas.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(canvas.queryByRole("textbox", { name: "Keys for Undo" })).toBeNull())
    await userEvent.click(await canvas.findByRole("button", { name: "Change keys for Redo" }))
    await userEvent.click(await canvas.findByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.queryByRole("textbox", { name: "Keys for Redo" })).toBeNull())
  }
}

export const SettingsKeyboardConflict: StoryObj = {
  name: "Settings, keyboard shortcuts someone changed into a clash",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "wide",
      Settings.initial,
      withKeys(Sample.data(appearanceOf(globals)), { undo: ["Ctrl+a n"], "go.settings": [] })
    ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText(/Ctrl\+A N is used by Undo and New transaction/)).toBeVisible()
    await expect(canvas.getByText("Not set")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Reset keys for Undo" }))
    await userEvent.click(canvas.getByRole("button", { name: "Reset all to the defaults" }))
  }
}

export const SettingsBeforeBudget: StoryObj = {
  name: "Settings, before a budget is started",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", Settings.initial, {
      ...Sample.data(appearanceOf(globals)),
      budget: Option.none()
    }),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("America/Toronto")).toBeVisible()
    await expect(canvas.queryByRole("switch", { name: "New transactions start cleared" })).toBeNull()
  }
}

const copiedElsewhere = {
  ...Sample.copying,
  copy: Sample.copying.copy === null ? null : { ...Sample.copying.copy, budgetId: Sample.otherBudget }
}

const copyingHere = {
  ...Sample.copying,
  copy: Sample.copying.copy === null ? null : { ...Sample.copying.copy, budgetId: Sample.unstartedBudget }
}

export const SettingsBudget: StoryObj = {
  name: "Settings, renaming, a fresh start and deleting the budget",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", Settings.initial, Sample.data(appearanceOf(globals))),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("textbox", { name: "Budget name" })).toHaveAttribute(
      "placeholder",
      "My Budget"
    )
    await userEvent.click(canvas.getByRole("button", { name: "Rename" }))
    await expect(await canvas.findByText("Name the budget")).toBeVisible()
    await userEvent.type(canvas.getByRole("textbox", { name: "Budget name" }), "Household")
    await waitFor(() => expect(canvas.queryByText("Name the budget")).toBeNull())
    await userEvent.type(canvas.getByRole("textbox", { name: "New budget's name" }), "Household 2027")
    await userEvent.click(canvas.getByRole("button", { name: "Fresh start" }))
    await userEvent.click(canvas.getByRole("button", { name: "Delete" }))
    await expect(await canvas.findByText("Delete My Budget?")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Keep it" }))
    await expect(await canvas.findByText("Delete this budget")).toBeVisible()
  }
}

export const SettingsYnabElsewhere: StoryObj = {
  name: "Settings, YNAB copied into another budget",
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "phone",
      Settings.initial,
      Sample.data(appearanceOf(globals), copiedElsewhere)
    ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("YNAB is copied into Household 2025")).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Sync now" })).toBeNull()
  }
}

export const SettingsYnabNotConnected: StoryObj = {
  name: "Settings, YNAB not connected",
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "phone",
      Settings.initial,
      Sample.data(appearanceOf(globals), Sample.notConnected)
    ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Connect YNAB")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }))
    await expect(await canvas.findByText("Paste the token from YNAB")).toBeVisible()
    await userEvent.type(canvas.getByRole("textbox", { name: "YNAB token" }), "token")
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }))
    await expect(await canvas.findByText("Working…")).toBeVisible()
  }
}

export const SettingsYnabConnected: StoryObj = {
  name: "Settings, YNAB connected and no copy yet",
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "phone",
      Settings.initial,
      Sample.data(appearanceOf(globals), Sample.connected)
    ),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Connected to Household")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Start the copy" }))
    await expect(await canvas.findByText("Working…")).toBeVisible()
  }
}

export const SettingsYnabCopying: StoryObj = {
  name: "Settings, copying YNAB and matching it",
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone"),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByText("Copying Household from November 2026")).toBeVisible()
    await expect(canvas.getByText("Synced Nov 2, 9:15 AM, and every hour")).toBeVisible()
    await expect(canvas.getByText("Matches YNAB")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Sync now" }))
    await expect(await canvas.findByText("Working…")).toBeVisible()
  }
}

export const SettingsYnabJustStarted: StoryObj = {
  name: "Settings, YNAB copy waiting for its first sync",
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "phone",
      Settings.initial,
      Sample.data(appearanceOf(globals), Sample.justStarted)
    ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Copying YNAB from November 2026")).toBeVisible()
    await expect(canvas.getByText("Waiting for the first sync")).toBeVisible()
  }
}

export const SettingsYnabDrifting: StoryObj = {
  name: "Settings, YNAB copy with differences and a failed sync",
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "phone",
      Settings.initial,
      Sample.data(appearanceOf(globals), Sample.drifting)
    ),
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Differences from YNAB: 3")).toBeVisible()
    await expect(
      canvas.getByText("The last sync failed: YNAB refused the request (429): Too many requests")
    ).toBeVisible()
    await expect(canvas.getByText("Chequing, Cleared balance")).toBeVisible()
    await expect(canvas.getByText("YNAB $1,250.00, Budget $1,210.00")).toBeVisible()
    await expect(canvas.getByText("Groceries, Available")).toBeVisible()
    await expect(canvas.getByText("YNAB $0.00, Budget $40.00")).toBeVisible()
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
        "This backup has 9 tables and 240 rows. Restoring replaces everything in Budget, for everyone, and signs everyone out. Restore it?"
      )
    ).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await expect(await canvas.findByRole("button", { name: "Back up now" })).toBeVisible()
  }
}

export const SettingsWithSecret: StoryObj = {
  name: "Settings, token just created",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", {
      ...Settings.initial,
      secret: Option.some("bud_secret_example")
    }),
  play: async ({ canvas, userEvent }) => {
    const box = await canvas.findByRole("status")
    await expect(box).toHaveTextContent("Copy this now. It won't be shown again.")
    await expect(box).toHaveTextContent(
      'claude mcp add --transport http budget https://budget.example/mcp --header "Authorization: Bearer bud_secret_example"'
    )

    await userEvent.click(canvas.getByRole("button", { name: "Done" }))
    await waitFor(() => expect(canvas.queryByRole("status")).toBeNull())
  }
}

export const SignIn: StoryObj = {
  name: "Sign in",
  render: (_args, { globals }: Context) => Programs.auth(appearanceOf(globals), "login", null),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Budget" })).toBeVisible()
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

export const PhoneApp: StoryObj = {
  name: "App on a phone",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("button", { name: /Ready to Assign$/ })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Budget" })).toHaveAttribute("aria-current", "page")

    await userEvent.click(canvas.getByRole("button", { name: "Reports" }))
    await expect(await canvas.findByRole("region", { name: "Balance over time" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Reports" })).toHaveAttribute("aria-current", "page")
    await userEvent.click(canvas.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("heading", { name: "Settings" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Settings" })).toHaveAttribute("aria-current", "page")
  }
}

export const DeskApp: StoryObj = {
  name: "App on a desktop",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 1400),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("button", { name: /Ready to Assign$/ })).toBeVisible()
    await expect(canvas.getByText("My Budget")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Reports" }))
    const report = within(await canvas.findByRole("region", { name: "Balance over time" }))
    await userEvent.click(report.getByRole("button", { name: "Combine" }))
    await waitFor(() => expect(report.getByRole("button", { name: "Combine" })).toHaveAttribute("aria-pressed", "true"))
    await userEvent.click(canvas.getByRole("button", { name: "Spending" }))
    await expect(await canvas.findByRole("region", { name: "Spending by category" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Net worth" }))
    await expect(await canvas.findByRole("region", { name: "Net worth" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Income" }))
    await expect(await canvas.findByRole("table", { name: "Income vs expense" })).toBeVisible()

    await userEvent.click(canvas.getByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("group", { name: "Palette" })).toBeVisible()
  }
}

const travelPlay: StoryObj["play"] = async ({ canvas, userEvent }) => {
  const bar = await canvas.findByRole("region", { name: `Time travel: it's ${longDay(Sample.budget.today)}` })
  await userEvent.click(within(bar).getByRole("button", { name: /Change date/ }))
  const week = await within(bar).findByRole("button", { name: "A week" })
  await expect(week).toBeVisible()
  await expect(await within(bar).findByLabelText("Travel to a date")).toBeVisible()
  await userEvent.click(week)
}

export const DesktopLeader: StoryObj = {
  name: "App on a desktop, after the leader key",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 1400, false, Option.some(Sample.budget), false, { keyPending: ["Ctrl+a"] }),
  play: async ({ canvas }) => {
    const hint = await canvas.findByRole("status", { name: "Keys pressed: ⌃A" })
    await expect(within(hint).getByText("New transaction")).toBeVisible()
    await expect(within(hint).getByText("7 more")).toBeVisible()
  }
}

export const PhoneLeaderGo: StoryObj = {
  name: "App on a phone, after the leader key and G",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 390, false, Option.some(Sample.budget), false, { keyPending: ["Ctrl+a", "g"] }),
  play: async ({ canvas }) => {
    const hint = await canvas.findByRole("status", { name: "Keys pressed: ⌃A G" })
    await expect(within(hint).getByText("Go to net worth")).toBeVisible()
  }
}

export const DesktopPalette: StoryObj = {
  name: "App on a desktop, the command palette",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 1400, false, Option.some(Sample.budget), false, {
      palette: { query: "", at: 0 }
    }),
  play: async ({ canvas, userEvent }) => {
    const palette = within(await canvas.findByRole("dialog", { name: "Command palette" }))
    const field = palette.getByRole("combobox", { name: "Search commands and places" })
    await waitFor(() => expect(field).toHaveFocus())
    await userEvent.type(field, "net")
    await expect(await palette.findByRole("option", { name: /Go to net worth/, selected: true })).toBeVisible()
    await userEvent.keyboard("{ArrowDown}")
    await expect(await palette.findByRole("option", { name: /New transaction/, selected: true })).toBeVisible()
    await userEvent.keyboard("{Control>}k{/Control}")
    await expect(await palette.findByRole("option", { name: /Go to net worth/, selected: true })).toBeVisible()
  }
}

export const DesktopHelp: StoryObj = {
  name: "App on a desktop, keyboard help",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 1400, false, Option.some(Sample.budget), false, { help: true }),
  play: async ({ canvas }) => {
    const help = within(await canvas.findByRole("dialog", { name: "Keyboard shortcuts" }))
    await waitFor(() => expect(help.getByRole("button", { name: "Close" })).toHaveFocus())
    await expect(help.getByRole("region", { name: "Go to" })).toHaveTextContent("Go to net worth⌃A G W")
  }
}

export const PhonePalette: StoryObj = {
  name: "App on a phone, the command palette",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 390, false, Option.some(Sample.budget), false, {
      palette: { query: "", at: 0 }
    }),
  play: async ({ canvas, userEvent }) => {
    const palette = within(await canvas.findByRole("dialog", { name: "Command palette" }))
    await userEvent.type(palette.getByRole("combobox", { name: "Search commands and places" }), "zzz")
    await expect(await palette.findByText("Nothing matches.")).toBeVisible()
    await userEvent.clear(palette.getByRole("combobox", { name: "Search commands and places" }))
    await expect(await palette.findByRole("option", { name: /Go to reports/ })).toBeVisible()
  }
}

export const PhoneTravelling: StoryObj = {
  name: "App on a phone, time travelling",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 390, false, Option.some(Sample.budget), true),
  play: travelPlay
}

export const DesktopTravelling: StoryObj = {
  name: "App on a desktop, time travelling",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 1400, false, Option.some(Sample.budget), true),
  play: travelPlay
}

export const StartApp: StoryObj = {
  name: "App, a new account starting its budget",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 390, false, Option.none(), false, {}, Sample.notConnected),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Start your budget" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Create budget" }))
    await expect(await canvas.findByText("Name the budget")).toBeVisible()
    await userEvent.type(canvas.getByRole("textbox", { name: "Budget name" }), "Household")
    await userEvent.click(canvas.getByRole("button", { name: "Create budget" }))
    await expect(await canvas.findByRole("button", { name: "Creating…" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }))
    await expect(await canvas.findByText("Paste the token from YNAB")).toBeVisible()
    await userEvent.type(canvas.getByRole("textbox", { name: "YNAB token" }), "token")
    await userEvent.click(canvas.getByRole("button", { name: "Connect" }))
    await expect(await canvas.findByRole("button", { name: "Working…" })).toBeVisible()
  }
}

export const StartAppYnabConnected: StoryObj = {
  name: "App, a new account copying YNAB from the start page",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 1400, false, Option.none(), false, {}, Sample.connected),
  play: async ({ canvas, userEvent }) => {
    await expect(await canvas.findByRole("heading", { name: "Copy Household from YNAB" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Start the copy" }))
    await expect(await canvas.findByRole("button", { name: "Working…" })).toBeVisible()
  }
}

export const StartAppYnabElsewhere: StoryObj = {
  name: "App, a new budget while YNAB is copied into another",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 390, false, Option.none(), false, {}, copiedElsewhere),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Start fresh" })).toBeVisible()
    await expect(canvas.queryByRole("heading", { name: /YNAB/ })).toBeNull()
  }
}

export const StartAppYnabCopying: StoryObj = {
  name: "App, a new account whose YNAB copy is on its first sync",
  render: (_args, { globals }: Context) =>
    Programs.app(appearanceOf(globals), 390, false, Option.none(), false, {}, copyingHere),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("heading", { name: "Copying Household from YNAB" })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: "Start the copy" })).toBeNull()
  }
}

const noAmountsIn = async (element: HTMLElement) => {
  await waitFor(() => expect(element.innerText).toContain("$•••"))
  await expect(element.innerText).not.toMatch(/\$\s?\d/)
  await expect(element.innerText).not.toMatch(/\d[\d,]*\.\d{2}/)
}

export const BudgetDemoMode: StoryObj = {
  name: "Budget, Demo mode",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.appLayout(appearanceOf(globals), "demo-budget", undefined, { _tag: "Budget" }, true),
  play: async ({ canvasElement }) => {
    await noAmountsIn(canvasElement)
  }
}

export const RegisterDemoMode: StoryObj = {
  name: "Account register, Demo mode",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) =>
    Programs.appLayout(
      appearanceOf(globals),
      "demo-register",
      undefined,
      { _tag: "Account", accountId: SampleAccounts.accountId(1) },
      true
    ),
  play: async ({ canvasElement }) => {
    await noAmountsIn(canvasElement)
  }
}

export const SettingsDemoMode: StoryObj = {
  name: "App on a phone, Demo mode on in Settings",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390, true),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Settings" }))
    await expect(await canvas.findByRole("switch", { name: "Demo mode" })).toHaveAttribute("aria-checked", "true")
  }
}

const openEntry = async (
  canvas: Parameters<NonNullable<StoryObj["play"]>>[0]["canvas"],
  userEvent: Parameters<NonNullable<StoryObj["play"]>>[0]["userEvent"]
) => {
  await userEvent.click(await canvas.findByRole("button", { name: "New transaction" }))

  return within(await canvas.findByRole("dialog", { name: "New transaction" }))
}

export const QuickEntry: StoryObj = {
  name: "Quick entry on a phone, the payee grid",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390),
  play: async ({ canvas, userEvent }) => {
    const grid = await openEntry(canvas, userEvent)
    await expect(await grid.findByRole("button", { name: /^Loblaws\b/ })).toBeVisible()
    await userEvent.type(grid.getByRole("searchbox", { name: "Who did you pay?" }), "lob")
    await expect(
      within(await grid.findByRole("group", { name: "Matching payees" })).getByRole("button", { name: /^Loblaws\b/ })
    ).toBeVisible()
    await userEvent.keyboard("{Enter}")
    await expect(await canvas.findByRole("dialog", { name: "New transaction for Loblaws" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Back to payees" }))
    const back = within(await canvas.findByRole("dialog", { name: "New transaction" }))
    await userEvent.type(back.getByRole("searchbox", { name: "Who did you pay?" }), "loblaws")
    await waitFor(() =>
      expect(within(back.getByRole("group", { name: "Matching payees" })).getAllByRole("button")).toHaveLength(1)
    )
    await userEvent.keyboard("{Escape}")
    await expect(await canvas.findByRole("button", { name: "New transaction" })).toBeVisible()
  }
}

export const QuickEntryKnownPayee: StoryObj = {
  name: "Quick entry on a phone, a payee it knows",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390),
  play: async ({ canvas, userEvent }) => {
    const grid = await openEntry(canvas, userEvent)
    await userEvent.click(await grid.findByRole("button", { name: /^Loblaws\b/ }))
    const form = within(await canvas.findByRole("dialog", { name: "New transaction for Loblaws" }))
    await userEvent.type(form.getByRole("textbox", { name: "Amount" }), "42.18")
    await userEvent.type(form.getByRole("textbox", { name: "Memo" }), "weekly shop")
    await userEvent.click(form.getByRole("button", { name: "Received" }))
    await waitFor(() => expect(form.getByRole("button", { name: "Received" })).toHaveAttribute("aria-pressed", "true"))
    await userEvent.click(form.getByRole("button", { name: "Spent" }))
    const cleared = form.getByRole("switch", { name: "Cleared" }).getAttribute("aria-checked")
    await userEvent.click(form.getByRole("switch", { name: "Cleared" }))
    await waitFor(() =>
      expect(form.getByRole("switch", { name: "Cleared" })).not.toHaveAttribute("aria-checked", cleared ?? "")
    )
    await userEvent.click(form.getByRole("button", { name: "Back to payees" }))
    await expect(await canvas.findByRole("dialog", { name: "New transaction" })).toBeVisible()
  }
}

export const QuickEntryNewPayee: StoryObj = {
  name: "Quick entry on a phone, a new payee and what it still needs",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390),
  play: async ({ canvas, userEvent }) => {
    const grid = await openEntry(canvas, userEvent)
    await userEvent.type(grid.getByRole("searchbox", { name: "Who did you pay?" }), "Night Market")
    await expect(await grid.findByRole("button", { name: "Night Market New payee" })).toBeVisible()
    await userEvent.keyboard("{Enter}")
    const form = within(await canvas.findByRole("dialog", { name: "New transaction for Night Market" }))
    await userEvent.click(form.getByRole("button", { name: "Save" }))
    await expect(await form.findByRole("alert")).toHaveTextContent("Enter an amount like 12.50")
    await userEvent.type(form.getByRole("textbox", { name: "Amount" }), "6.50{Enter}")
    await waitFor(() => expect(form.getByRole("alert")).toHaveTextContent("Choose a category"))
    await userEvent.click(form.getByRole("button", { name: "Category" }))
    const picker = within(await canvas.findByRole("dialog", { name: "Choose category" }))
    await userEvent.type(picker.getByRole("searchbox", { name: "Search categories" }), "groc{Enter}")
    await expect(await form.findByRole("button", { name: /^Category: / })).toBeVisible()
    const account = form.getByRole("combobox", { name: "Account" })
    await userEvent.selectOptions(account, within(account).getAllByRole("option")[1] ?? "")
    await userEvent.clear(form.getByLabelText("Date"))
    await userEvent.type(form.getByLabelText("Date"), "2026-02-14")
    await userEvent.click(form.getByRole("button", { name: "Save" }))
    await expect(await canvas.findByRole("button", { name: "New transaction" })).toBeVisible()
  }
}

export const QuickEntryEditing: StoryObj = {
  name: "Quick entry on a phone, pinning payees and choosing icons",
  render: (_args, { globals }: Context) => Programs.app(appearanceOf(globals), 390),
  play: async ({ canvas, userEvent }) => {
    const grid = await openEntry(canvas, userEvent)
    await userEvent.click(await grid.findByRole("button", { name: "Edit" }))
    await expect(await grid.findByText("Pin payees and choose their icons")).toBeVisible()
    await userEvent.click(await grid.findByRole("button", { name: "Icon for Loblaws" }))
    const editor = within(await canvas.findByRole("dialog", { name: "Icon for Loblaws" }))
    await expect(editor.getByRole("group", { name: "Emojis" })).toBeVisible()
    await userEvent.clear(editor.getByRole("textbox", { name: "Website" }))
    await userEvent.type(editor.getByRole("textbox", { name: "Website" }), "loblaws.ca")
    await userEvent.tab()
    await userEvent.click(editor.getByRole("button", { name: "Use" }))
    await userEvent.click(await grid.findByRole("button", { name: "Icon for Costco" }))
    await userEvent.click(
      within(await canvas.findByRole("dialog", { name: "Icon for Costco" })).getByRole("button", { name: "Use 🛒" })
    )
    await userEvent.click(await grid.findByRole("button", { name: "Icon for Netflix" }))
    await userEvent.click(
      within(await canvas.findByRole("dialog", { name: "Icon for Netflix" })).getByRole("button", {
        name: "Use the default"
      })
    )
    await userEvent.click(await grid.findByRole("button", { name: "Icon for Walmart" }))
    await userEvent.click(
      within(await canvas.findByRole("dialog", { name: "Icon for Walmart" })).getByRole("button", {
        name: "Back to payees"
      })
    )
    await userEvent.click(await grid.findByRole("button", { name: "Pin ACME Corp" }))
    await userEvent.click(await grid.findByRole("button", { name: "Unpin Tim Hortons" }))
    await userEvent.click(await grid.findByRole("button", { name: /^Find missing icons/ }))
    await expect(await canvas.findByRole("button", { name: "Done" })).toBeVisible()
  }
}
