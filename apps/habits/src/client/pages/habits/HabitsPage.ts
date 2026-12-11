import { Option } from "effect"
import type { Catalogue } from "../../../features/habits/contract.ts"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { DataTable, clipped, fitted } from "../../components/data/DataTable.ts"
import { Dot, Dots, Item, Label, Value } from "../../components/data/Item.ts"
import { Meter } from "../../components/data/Meter.ts"
import { HabitListRow } from "../../components/habits/HabitListRow.ts"
import { RowName, RowNote, RowText } from "../../components/habits/TapRow.ts"
import { Card } from "@sth-life/framework/client/components/layout/Card.ts"
import { Columns } from "@sth-life/framework/client/components/layout/Columns.ts"
import { EmptyState } from "@sth-life/framework/client/components/layout/EmptyState.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import { Section } from "@sth-life/framework/client/components/layout/Section.ts"
import { Sheet } from "@sth-life/framework/client/components/layout/Sheet.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import type { Category } from "@sth-life/habits-domain/catalogue/Category.ts"
import type { Habit } from "@sth-life/habits-domain/catalogue/Habit.ts"
import { hueVar } from "../../theme/hues.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { CategoryEditor } from "./editor/CategoryEditor.ts"
import { GroupEditor } from "./editor/GroupEditor.ts"
import { HabitEditor } from "./editor/HabitEditor.ts"
import type { Draft } from "./editor/draft.ts"
import { counted, slotLabels } from "../../lib/wording.ts"
import { groupHabits, groupNote, groupOf, groupSlot, restBetween, summary } from "./habit.ts"
import { Message } from "./update.ts"
import type { Overview } from "@sth-life/rewards-contract/Rewards.ts"
import { RewardField } from "../../components/habits/RewardField.ts"
import { draftFor, rewardState } from "./reward.ts"
import type { Model } from "./update.ts"

export type Props = {
  readonly ui: Model
  readonly rewards: Overview | null
  readonly look: Look
  readonly categories: ReadonlyArray<Category>
  readonly habits: ReadonlyArray<Habit>
  readonly groups: Catalogue["groups"]
  readonly rates: ReadonlyMap<string, number | null>
}

const editor = (h: HtmlBuilder<Message>, props: Props, draft: Draft): Html =>
  HabitEditor(h, {
    look: props.look,
    draft,
    categories: props.categories,
    group: groupSlot(draft, props, props.ui.choosingGroup),
    toMessage: (message) => Message.GotEditor({ message }),
    more: rewardFields(h, props, draft),
    onSave: Message.Saved(),
    onCancel: Message.Cancelled(),
    onArchive: Message.Archived(),
    onLog: Message.LoggedToday(),
    onNewCategory: Message.StartedCategory(),
    groupActions: {
      onChoose: (open) => Message.ChoosingGroup({ open }),
      onJoin: (id) => Message.JoinedGroup({ id }),
      onNew: Message.StartedGroup({ habitId: draft.habitId }),
      onEdit: (id) => Message.OpenedGroup({ id }),
      onLeave: Message.LeftGroup()
    }
  })

const rewardFields = (h: HtmlBuilder<Message>, props: Props, draft: Draft): ReadonlyArray<Html> => {
  const habitId = draft.habitId

  if (habitId === null) return []
  const state = rewardState(props.rewards, habitId, props.ui.reward)

  if (state === null) return []

  return [
    RewardField(h, {
      state,
      onSetUp: Message.SettingUpReward(),
      onEdit:
        state._tag === "On" ? Message.EditingReward({ draft: draftFor(state.reward) }) : Message.SettingUpReward(),
      onChange: (value) => Message.ChangedRewardAmount({ value }),
      onLeave: Message.LeftRewardAmount(),
      onSave: Message.SavedReward({ habitId }),
      onCancel: Message.CancelledReward(),
      onStop: state._tag === "On" ? Message.StoppedReward({ rewardId: state.reward.id }) : Message.CancelledReward()
    })
  ]
}

const sheets = (h: HtmlBuilder<Message>, props: Props, placement: "cover" | "side"): ReadonlyArray<Html> =>
  stacked(h, props, placement).slice(-1)

const stacked = (h: HtmlBuilder<Message>, props: Props, placement: "cover" | "side"): ReadonlyArray<Html> => [
  ...Option.match(props.ui.draft, {
    onNone: () => [],
    onSome: (draft) => [Sheet(h, { label: "Habit", placement, children: [editor(h, props, draft)] })]
  }),
  ...Option.match(props.ui.category, {
    onNone: () => [],
    onSome: (draft) => [
      Sheet(h, {
        label: "Category",
        placement,
        children: [
          CategoryEditor(h, {
            look: props.look,
            name: draft.name,
            hue: draft.hue,
            onName: (name) => Message.ChangedCategoryName({ name }),
            onNameLeft: Message.LeftCategoryName(),
            onHue: (hue) => Message.ChoseCategoryHue({ hue }),
            onSave: Message.SavedCategory(),
            onCancel: Message.CancelledCategory()
          })
        ]
      })
    ]
  }),
  ...Option.match(props.ui.group, {
    onNone: () => [],
    onSome: (draft) => [
      Sheet(h, {
        label: "Group",
        placement,
        children: [
          GroupEditor(h, {
            look: props.look,
            draft,
            habits: props.habits,
            groups: props.groups,
            toMessage: (message) => Message.GotGroup({ message }),
            onSave: Message.SavedGroup(),
            onRemove: Message.RemovedGroup(),
            onCancel: Message.CancelledGroup()
          })
        ]
      })
    ]
  })
]

const habitNote = (props: Props, habit: Habit): string =>
  [summary(habit), slotLabels[habit.slot], groupOf(habit.id, props.groups)?.name ?? ""]
    .filter((part) => part !== "")
    .join(" · ")

const listRow = (h: HtmlBuilder<Message>, props: Props, habit: Habit, first: boolean): Html =>
  HabitListRow(h, {
    first,
    onOpen: Message.OpenedHabit({ id: habit.id }),
    children: [
      Dot(h, { hue: hueVar(habit.hue), hollow: habit.kind === "avoid" }),
      RowText(h, {
        children: [RowName(h, { text: habit.name }), RowNote(h, { text: habitNote(props, habit) })]
      })
    ]
  })

const categorySection = (h: HtmlBuilder<Message>, props: Props, category: Category): Html => {
  const habits = props.habits.filter((habit) => habit.categoryId === category.id)

  return Section(h, {
    look: props.look,
    title: category.name,
    spaced: true,
    children: [
      habits.length === 0
        ? EmptyState(h, { title: "No habits yet", text: `Nothing in ${category.name} yet.` })
        : Card(h, { look: props.look, children: habits.map((habit, index) => listRow(h, props, habit, index === 0)) })
    ]
  })
}

type Group = Props["groups"][number]

const memberDots = (h: HtmlBuilder<Message>, props: Props, group: Group): Html =>
  Dots(h, {
    hues: group.habitIds.flatMap((id) =>
      props.habits.filter((habit) => habit.id === id).map((habit) => hueVar(habit.hue))
    )
  })

const groupRow = (h: HtmlBuilder<Message>, props: Props, group: Group, first: boolean): Html =>
  HabitListRow(h, {
    first,
    onOpen: Message.OpenedGroup({ id: group.id }),
    children: [
      memberDots(h, props, group),
      RowText(h, {
        children: [RowName(h, { text: group.name }), RowNote(h, { text: groupNote(group, props.habits) })]
      })
    ]
  })

const noGroups = (h: HtmlBuilder<Message>) =>
  EmptyState(h, {
    title: "No groups yet",
    text: "Group habits that shouldn't land on the same day, like the gym and a bike ride, with rest days between.",
    action: { label: "New group", onPress: Message.StartedGroup({ habitId: null }) }
  })

const groupsSection = (h: HtmlBuilder<Message>, props: Props, body: Html): Html =>
  Section(h, {
    look: props.look,
    title: "Groups",
    spaced: true,
    children:
      props.groups.length === 0
        ? [noGroups(h)]
        : [
            Stack(h, {
              gap: 12,
              children: [
                body,
                Stack(h, {
                  direction: "row",
                  children: [
                    Button(h, { label: "New group", onPress: Message.StartedGroup({ habitId: null }), tone: "quiet" })
                  ]
                })
              ]
            })
          ]
  })

const groupCards = (h: HtmlBuilder<Message>, props: Props): Html =>
  groupsSection(
    h,
    props,
    Card(h, { look: props.look, children: props.groups.map((group, index) => groupRow(h, props, group, index === 0)) })
  )

const groupTable = (h: HtmlBuilder<Message>, props: Props): Html =>
  groupsSection(
    h,
    props,
    Card(h, {
      look: props.look,
      children: [
        DataTable(h, {
          columns: [clipped("Group"), clipped("Habits"), fitted("Spacing")],
          rows: props.groups.map((group) => ({
            key: group.id,
            selected: Option.exists(props.ui.group, (draft) => draft.groupId === group.id),
            onSelect: Message.OpenedGroup({ id: group.id }),
            cells: [
              Item(h, { children: [memberDots(h, props, group), Label(h, { text: group.name })] }),
              groupHabits(group, props.habits),
              restBetween(group.restDays)
            ]
          }))
        })
      ]
    })
  )

const actions = (h: HtmlBuilder<Message>) => [
  Button(h, { label: "New category", onPress: Message.StartedCategory(), tone: "quiet" }),
  Button(h, { label: "New habit", onPress: Message.StartedNew() })
]

const empty = (h: HtmlBuilder<Message>) =>
  EmptyState(h, {
    title: "Start with a category",
    text: "Categories group habits, like Fitness or Reading. Add one, then add habits to it.",
    action: { label: "New category", onPress: Message.StartedCategory() }
  })

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Habits", actions: actions(h) }),
      ...(props.categories.length === 0
        ? [empty(h)]
        : [...props.categories.map((category) => categorySection(h, props, category)), groupCards(h, props)]),
      ...sheets(h, props, "cover")
    ]
  })

const categoryName = (props: Props, habit: Habit) =>
  props.categories.find((category) => category.id === habit.categoryId)?.name ?? ""

const rateCell = (h: HtmlBuilder<Message>, props: Props, habit: Habit): Html => {
  const rate = props.rates.get(habit.id) ?? null

  return Item(h, {
    children: [
      Meter(h, { hue: hueVar(habit.hue), share: (rate ?? 0) / 100 }),
      Value(h, { text: rate === null ? "–" : `${rate}%` })
    ]
  })
}

const table = (h: HtmlBuilder<Message>, props: Props): Html =>
  Card(h, {
    look: props.look,
    children: [
      DataTable(h, {
        columns: [
          clipped("Habit"),
          fitted("Category"),
          clipped("Target"),
          fitted("When"),
          fitted("Weight"),
          fitted("Last 4 weeks")
        ],
        rows: props.habits.map((habit) => ({
          key: habit.id,
          selected: Option.exists(props.ui.draft, (draft) => draft.habitId === habit.id),
          onSelect: Message.OpenedHabit({ id: habit.id }),
          cells: [
            Item(h, {
              children: [
                Dot(h, { hue: hueVar(habit.hue), hollow: habit.kind === "avoid" }),
                Label(h, { text: habit.name })
              ]
            }),
            categoryName(props, habit),
            summary(habit),
            slotLabels[habit.slot],
            `${habit.weight}×`,
            rateCell(h, props, habit)
          ]
        }))
      })
    ]
  })

const hasSheet = (props: Props) =>
  [Option.isSome(props.ui.draft), Option.isSome(props.ui.category), Option.isSome(props.ui.group)].includes(true)

export const deskPage = (props: Props, h: HtmlBuilder<Message>): Html =>
  Columns(h, {
    template: hasSheet(props) ? "minmax(0, 1fr) 400px" : "minmax(0, 1fr)",
    children: [
      Stack(h, {
        gap: 0,
        children: [
          PageHeader(h, {
            look: props.look,
            title: "Habits",
            subtitle: `${counted(props.habits.length, "habit")} in ${counted(props.categories.length, "category", "categories")}`,
            actions: actions(h)
          }),
          ...(props.categories.length === 0 ? [empty(h)] : [table(h, props), groupTable(h, props)])
        ]
      }),
      ...sheets(h, props, "side")
    ]
  })

export const view = defineView<Props, Message>(page)

export const deskView = defineView<Props, Message>(deskPage)
