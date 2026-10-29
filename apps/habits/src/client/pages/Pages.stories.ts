import type { Meta, StoryObj } from "@storybook/html-vite"
import { Option } from "effect"
import { expect, userEvent, waitFor, within } from "storybook/test"
import * as Habits from "./habits/update.ts"
import { Cents, RewardId } from "@sth-life/rewards-contract/Rewards.ts"
import type { RewardView } from "@sth-life/rewards-contract/Rewards.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import * as Sample from "../sample/sample.ts"
import { appearanceOf } from "@sth-life/framework/client/stories/globals.ts"
import type { Globals } from "@sth-life/framework/client/stories/globals.ts"
import * as Programs from "../stories/programs.ts"
import { fromHabit } from "./habits/editor/draft.ts"

const meta: Meta = { title: "Pages", parameters: { layout: "centered" } }

export default meta

type Context = { readonly globals: Globals }

const editingGym = (): Habits.Model => ({
  ...Habits.initial,
  draft: Option.fromNullishOr(Sample.habits.find((habit) => habit.name === "Gym")).pipe(Option.map(fromHabit))
})

export const Today: StoryObj = { render: (_args, { globals }: Context) => Programs.today(appearanceOf(globals)) }

export const TodayEarlierDay: StoryObj = {
  name: "Today, an earlier day",
  render: (_args, { globals }: Context) => Programs.today(appearanceOf(globals)),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "Day before" }))
    await waitFor(() => expect(canvas.getByText("Saturday")).toBeTruthy())
    await userEvent.click(canvas.getByRole("button", { name: "Today" }))
    await waitFor(() => expect(canvas.queryByRole("button", { name: "Today" })).toBeNull())
  }
}

export const TodayAllDone: StoryObj = {
  name: "Today, all done",
  render: (_args, { globals }: Context) =>
    Programs.today(appearanceOf(globals), "phone", Sample.allDone(appearanceOf(globals)))
}

export const TodayEmpty: StoryObj = {
  name: "Today, new account",
  render: (_args, { globals }: Context) =>
    Programs.today(appearanceOf(globals), "phone", Sample.empty(appearanceOf(globals)))
}

export const Progress4Weeks: StoryObj = {
  name: "Progress, 4 weeks",
  render: (_args, { globals }: Context) =>
    Programs.progress(appearanceOf(globals), {
      weeks: 4,
      expanded: [Sample.categories[1]?.id].flatMap((id) => (id === undefined ? [] : [id]))
    })
}

export const Progress26Weeks: StoryObj = {
  name: "Progress, 26 weeks",
  render: (_args, { globals }: Context) => Programs.progress(appearanceOf(globals), { weeks: 26, expanded: [] })
}

export const HabitList: StoryObj = {
  name: "Habits",
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "phone", Habits.initial)
}

export const HabitEditor: StoryObj = {
  name: "Habit editor",
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "phone", editingGym())
}

const gym = Sample.habits.find((habit) => habit.name === "Gym")

const gymReward: RewardView = {
  id: RewardId.make("01900000-0000-7000-8000-000000000001"),
  habitId: gym?.id ?? "",
  habitName: "Gym",
  amount: Cents.make(10000),
  weeks: [
    { week: Day.make("2026-11-01"), state: "waiting", amount: 10000, wishName: "Tablet", note: null },
    { week: Day.make("2026-10-25"), state: "treat", amount: 10000, wishName: "Tablet", note: null }
  ]
}

export const HabitReward: StoryObj = {
  name: "Habit editor, reward running",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "phone", editingGym(), Sample.data(appearanceOf(globals)), {
      unavailable: null,
      rewards: [gymReward]
    }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText("$100 held back each week")).toBeTruthy()
    await expect(canvas.getByText("Perfect week: $100 went back to Tablet")).toBeTruthy()
    await userEvent.click(canvas.getByRole("button", { name: "Change" }))
    const amount = await canvas.findByRole("textbox", { name: "Amount held back each week, in dollars" })
    await expect(amount).toHaveValue("100")
    await userEvent.clear(amount)
    await userEvent.type(amount, "lots")
    await userEvent.click(canvas.getByRole("button", { name: "Save amount" }))
    await expect(await canvas.findByText("Write an amount in dollars, like 100 or 25.50")).toBeTruthy()
  }
}

export const HabitRewardOffer: StoryObj = {
  name: "Habit editor, reward offered",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "phone", editingGym(), Sample.data(appearanceOf(globals)), {
      unavailable: null,
      rewards: []
    }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: "Set up a reward" }))
    await expect(await canvas.findByRole("textbox", { name: "Amount held back each week, in dollars" })).toHaveValue(
      "100"
    )
    await userEvent.click(canvas.getAllByRole("button", { name: "Cancel" }).at(-1) ?? canvasElement)
  }
}

export const HabitRewardUnavailable: StoryObj = {
  name: "Habit editor, rewards unavailable",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "phone", editingGym(), Sample.data(appearanceOf(globals)), {
      unavailable: "Rewards need you signed in with Pocket ID in Habits and Wish Farm, so both know it's you.",
      rewards: []
    }),
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByText(/Rewards need you signed in with Pocket ID/)).toBeTruthy()
  }
}

export const HabitsEmpty: StoryObj = {
  name: "Habits, new account",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "phone", Habits.initial, Sample.empty(appearanceOf(globals)))
}

const grouped = (globals: Globals) => Sample.grouped(appearanceOf(globals))

export const HabitGroups: StoryObj = {
  name: "Habits, with groups",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "phone", Habits.initial, grouped(globals)),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole("button", { name: /^Workouts/ }))
    const sheet = within(await canvas.findByRole("dialog", { name: "Group" }))
    await expect(
      sheet.getByText(
        "Gym and Bike ride never land on the same day, with at least 1 rest day between them, across weeks too."
      )
    ).toBeTruthy()
    await expect(sheet.getByRole("button", { name: /^Bike ride/, pressed: true })).toBeTruthy()
  }
}

export const HabitGroupsWide: StoryObj = {
  name: "Habits, with groups, wide",
  render: (_args, { globals }: Context) =>
    Programs.habits(appearanceOf(globals), "wide", Habits.initial, grouped(globals))
}

export const NewGroup: StoryObj = {
  name: "Group editor, new",
  render: (_args, { globals }: Context) =>
    Programs.habits(
      appearanceOf(globals),
      "phone",
      Habits.update(Habits.initial, Habits.Message.StartedGroup({ habitId: null }), {
        ...grouped(globals).catalogue,
        today: Sample.today
      }).model,
      grouped(globals)
    ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const sheet = within(await canvas.findByRole("dialog", { name: "Group" }))
    await userEvent.click(sheet.getByRole("button", { name: "Add group" }))
    await waitFor(() => expect(sheet.getByText("Choose at least two habits")).toBeTruthy())
    await expect(sheet.getByRole("button", { name: /^Gym/ }).hasAttribute("disabled")).toBe(true)
    await userEvent.click(sheet.getByRole("button", { name: /^Meditate/ }))
    await userEvent.click(sheet.getByRole("button", { name: /^Read 20 minutes/ }))
    await waitFor(() => expect(sheet.queryByText("Choose at least two habits")).toBeNull())
  }
}

export const AddToGroup: StoryObj = {
  name: "Habit editor, adding to a group",
  render: (_args, { globals }: Context) => {
    const data = grouped(globals)
    const laundry = data.catalogue.habits.find((habit) => habit.name === "Laundry")
    const ui = { ...Habits.initial, draft: Option.fromNullishOr(laundry).pipe(Option.map(fromHabit)) }

    return Programs.habits(appearanceOf(globals), "phone", ui, data)
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const habitSheet = within(await canvas.findByRole("dialog", { name: "Habit" }))
    await userEvent.click(habitSheet.getByRole("button", { name: "Add to group" }))
    await waitFor(() => expect(habitSheet.getByText("Pick a group, or start a new one with this habit.")).toBeTruthy())
    await expect(habitSheet.getByRole("button", { name: /^Workouts/ })).toBeTruthy()
    await userEvent.click(habitSheet.getByRole("button", { name: /^New group/ }))
    const groupSheet = within(await canvas.findByRole("dialog", { name: "Group" }))
    await expect(groupSheet.getByRole("button", { name: /^Laundry/, pressed: true })).toBeTruthy()
  }
}

export const Settings: StoryObj = {
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "phone")
}

export const SettingsBackupReady: StoryObj = {
  name: "Settings, backup ready to save",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", {
      _tag: "Ready",
      href: "data:application/json;charset=utf-8,%7B%7D",
      fileName: "habits-my-data.json"
    }),
  play: async ({ canvasElement }) => {
    const link = await within(canvasElement).findByRole("link", { name: "Save file" })
    await expect(link.getAttribute("download")).toBe("habits-my-data.json")
  }
}

export const SettingsRestoreConfirm: StoryObj = {
  name: "Settings, confirming a restore",
  render: (_args, { globals }: Context) =>
    Programs.settings(appearanceOf(globals), "phone", {
      _tag: "Confirming",
      file: "{}",
      summary: { categories: 5, habits: 14, entries: 1203, boards: 2 }
    }),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(
      "This file has 14 habits, 5 categories, 1203 taps, undos and slips, 2 dashboards. Import it?"
    )
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.getByRole("button", { name: "Choose file" })).toBeTruthy())
  }
}

export const SettingsAdminRestore: StoryObj = {
  name: "Settings, an admin confirming a whole-app restore",
  render: (_args, { globals }: Context) =>
    Programs.settings(
      appearanceOf(globals),
      "phone",
      { _tag: "Idle" },
      { _tag: "Confirming", file: "{}", summary: { tables: 12, rows: 1340 } }
    ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(
      "This backup has 12 tables and 1,340 rows. Restoring replaces everything in habits, for everyone, and signs everyone out. Restore it?"
    )
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(canvas.getByRole("button", { name: "Back up now" })).toBeTruthy())
  }
}

export const SignIn: StoryObj = {
  name: "Sign in",
  render: (_args, { globals }: Context) => Programs.auth(appearanceOf(globals), "login", null)
}

export const SignUpError: StoryObj = {
  name: "Sign up, username taken",
  render: (_args, { globals }: Context) =>
    Programs.auth(appearanceOf(globals), "signup", "The username shane is already taken")
}

export const DeskHabits: StoryObj = {
  name: "Desktop habits",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.habits(appearanceOf(globals), "wide", editingGym())
}

export const DeskSettings: StoryObj = {
  name: "Desktop settings",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.settings(appearanceOf(globals), "wide")
}

export const Overview: StoryObj = {
  name: "Dashboard, overview",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), 0, false)
}

export const ByTimeOfDay: StoryObj = {
  name: "Dashboard, by time of day",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), 1, false)
}

export const EditingLayout: StoryObj = {
  name: "Dashboard, editing layout",
  parameters: { layout: "fullscreen" },
  render: (_args, { globals }: Context) => Programs.dashboard(appearanceOf(globals), 0, true)
}

export const PocketIdSignIn: StoryObj = {
  name: "Sign in with Pocket ID",
  render: (_args, { globals }: Context) => Programs.auth(appearanceOf(globals), "login", null, true)
}
