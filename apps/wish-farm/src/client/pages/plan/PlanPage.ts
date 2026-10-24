import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { Card } from "@sth-life/framework/client/components/layout/Card.ts"
import { EmptyState } from "@sth-life/framework/client/components/layout/EmptyState.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import { Section } from "@sth-life/framework/client/components/layout/Section.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { Toolbar } from "../../components/layout/Toolbar.ts"
import { BlankCell, CalendarMonth, DayCell, WeekdayRow } from "../../components/plan/Calendar.ts"
import { DayBlock, DaySheet, EventLine, MonthDivider } from "../../components/plan/Days.ts"
import { Panes, ScrollLock } from "../../components/plan/Panes.ts"
import { Timeline, TimelineItem } from "../../components/plan/Timeline.ts"
import type { Tone } from "../../components/plan/Timeline.ts"
import { SettingRow, SettingText } from "@sth-life/framework/client/components/settings/SettingRow.ts"
import { money, shortDay } from "../../lib/format.ts"
import { byMonth, calendarMonths, monthGrid, monthName, totalsOf } from "./days.ts"
import type { PlanDay } from "./days.ts"
import { shown } from "./props.ts"
import type { MilestoneKind, PageProps } from "./props.ts"
import { Message, shownView } from "./update.ts"
import type { View } from "./update.ts"

export type { PageProps as Props } from "./props.ts"

type H = HtmlBuilder<Message>

const tones: { readonly [kind in MilestoneKind]: Tone } = {
  funded: "wish",
  payoff: "celebrate",
  stops: "ends",
  windfall: "money",
  missed: "warning"
}

const comingUp = (h: H, props: PageProps, spaced = false): Html =>
  Section(h, {
    look: props.look,
    title: "Coming up",
    spaced,
    children: [
      Timeline(h, {
        label: "Coming up",
        children: props.milestones.map((milestone, index) =>
          TimelineItem(h, {
            day: milestone.day,
            first: index === 0,
            last: index === props.milestones.length - 1,
            date: shortDay(milestone.day, props.today),
            tone: tones[milestone.kind],
            title: milestone.title,
            detail: milestone.detail
          })
        )
      })
    ]
  })

const notYet = (h: H, props: PageProps): ReadonlyArray<Html> =>
  props.waiting.length === 0
    ? []
    : [
        Section(h, {
          look: props.look,
          title: "Not in the next three years",
          spaced: true,
          children: [
            Card(h, {
              look: props.look,
              children: props.waiting.map((name, index) =>
                SettingRow(h, { first: index === 0, children: [SettingText(h, { label: name })] })
              )
            })
          ]
        })
      ]

const dayBlock = (h: H, props: PageProps, entry: PlanDay, first: boolean, marked = true): Html =>
  DayBlock(h, {
    day: entry.day,
    date: shortDay(entry.day, props.today),
    cash: `Left ${money(entry.cash)}`,
    first,
    selected: marked && Option.contains(props.ui.selected, entry.day),
    children: entry.events.map((event) => EventLine(h, shown(event)))
  })

const timeline = (h: H, props: PageProps): ReadonlyArray<Html> =>
  byMonth(props.days).flatMap((group) => [
    MonthDivider(h, { name: monthName(group.month) }),
    ...group.days.map((entry, index) => dayBlock(h, props, entry, index === 0))
  ])

const cellLabel = (props: PageProps, day: Day, count: number): string =>
  `${shortDay(day, props.today)}, ${count} ${count === 1 ? "event" : "events"}`

const month = (h: H, props: PageProps, first: Day, roomy: boolean): Html => {
  const inMonth = props.days.filter((entry) => entry.day.startsWith(first.slice(0, 7)))
  const totals = totalsOf(inMonth)

  return CalendarMonth(h, {
    name: monthName(first),
    totals: { in: money(totals.in), out: money(totals.out), saved: money(totals.saved) },
    children: monthGrid(first, inMonth)
      .flat()
      .map((cell) =>
        cell.inMonth
          ? DayCell(h, {
              day: cell.day,
              number: Number(cell.day.slice(8, 10)),
              label: cellLabel(props, cell.day, cell.events.length),
              today: cell.day === props.today,
              past: cell.day < props.today,
              selected: Option.contains(props.ui.selected, cell.day),
              roomy,
              onSelect: Message.SelectedDay({ day: cell.day }),
              chips: cell.events.map((event) => {
                const display = shown(event)

                return { tone: display.tone, label: display.label, amount: display.brief }
              })
            })
          : BlankCell(h)
      )
  })
}

const calendar = (h: H, props: PageProps, roomy: boolean): ReadonlyArray<Html> => [
  WeekdayRow(h),
  ...calendarMonths(props.today, props.days).map((first) => month(h, props, first, roomy))
]

const chosen = (h: H, props: PageProps, day: Day): Html => {
  const entry = props.days.find((each) => each.day === day)

  return dayBlock(h, props, entry === undefined ? { day, cash: 0, events: [] } : entry, true, false)
}

const sheet = (h: H, props: PageProps): ReadonlyArray<Html> =>
  Option.match(props.ui.selected, {
    onNone: () => [],
    onSome: (day: Day) => [DaySheet(h, { onClose: Message.ClosedDay(), children: [chosen(h, props, day)] })]
  })

const tabs = (h: H, props: PageProps, wide: boolean): Html =>
  Segmented(h, {
    look: props.look,
    label: "Plan view",
    options: [
      ...(wide ? [] : [{ value: "overview" as const, label: "Overview" }]),
      { value: "timeline", label: "Timeline" },
      { value: "calendar", label: "Calendar" }
    ],
    selected: shownView(props.ui.view, wide),
    onChoose: (view: View) => Message.ChoseView({ view })
  })

const phone = (h: H, props: PageProps): ReadonlyArray<Html> => {
  if (props.ui.view === "overview") return [comingUp(h, props), ...notYet(h, props)]
  if (props.ui.view === "timeline") return [Stack(h, { gap: 0, children: timeline(h, props) })]

  return [Stack(h, { gap: 0, children: calendar(h, props, false) }), ...sheet(h, props)]
}

const pane = (name: "first" | "second", label: string, children: ReadonlyArray<Html>) => ({ name, label, children })

const calendarShown = (props: PageProps): boolean => shownView(props.ui.view, true) === "calendar"

const twoPanes = (h: H, props: PageProps): Html => {
  const split = props.layout === "medium" ? "even" : "wide"

  return calendarShown(props)
    ? Panes(h, {
        split,
        together: props.ui.together,
        first: pane("first", "Calendar", calendar(h, props, props.layout === "wide")),
        second: pane("second", "Day by day", timeline(h, props))
      })
    : Panes(h, {
        split,
        together: props.ui.together,
        first: pane("first", "Day by day", timeline(h, props)),
        second: pane("second", "Milestones", [comingUp(h, props, true), ...notYet(h, props)])
      })
}

const toolbar = (h: H, props: PageProps): Html =>
  Toolbar(h, {
    title: "Plan",
    start: [tabs(h, props, true)],
    end: [ScrollLock(h, { locked: props.ui.together, onToggle: Message.ToggledTogether() })]
  })

const empty = (h: H): Html =>
  EmptyState(h, {
    title: "Nothing planned yet",
    text: "Your paycheques, bills and wishes will appear here as a timeline once they are set up."
  })

export const page = (props: PageProps, h: H): Html => {
  const header = PageHeader(h, { look: props.look, title: "Plan" })
  if (!props.started) return Screen(h, { children: [header, empty(h)] })
  if (props.layout === "compact")
    return Screen(h, {
      children: [header, Stack(h, { gap: 18, children: [tabs(h, props, false), ...phone(h, props)] })]
    })

  return Screen(h, { fill: true, children: [toolbar(h, props), twoPanes(h, props)] })
}

export const view = defineView<PageProps, Message>(page)
