import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import type { Day } from "@sth-life/kernel/Day.ts"
import { Segmented } from "../../components/controls/Segmented.ts"
import { Card } from "../../components/layout/Card.ts"
import { Columns } from "../../components/layout/Columns.ts"
import { Hint } from "../../components/layout/Hint.ts"
import { Stack } from "../../components/layout/Stack.ts"
import { EmptyState } from "../../components/layout/EmptyState.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { CalendarCell, CalendarGrid, CellEvents, MonthNav } from "../../components/plan/Calendar.ts"
import { DayBlock, EventLine, MonthDivider } from "../../components/plan/Days.ts"
import { Timeline, TimelineItem } from "../../components/plan/Timeline.ts"
import type { Tone } from "../../components/plan/Timeline.ts"
import { SettingRow, SettingText } from "../../components/settings/SettingRow.ts"
import { money, shortDay } from "../../lib/format.ts"
import { byMonth, monthGrid, monthName } from "./days.ts"
import type { PlanDay } from "./days.ts"
import { shown } from "./props.ts"
import type { MilestoneKind, PageProps } from "./props.ts"
import { Message, shownMonth } from "./update.ts"
import type { View } from "./update.ts"

export type { PageProps as Props } from "./props.ts"

const tones: { readonly [kind in MilestoneKind]: Tone } = {
  funded: "wish",
  payoff: "celebrate",
  stops: "ends",
  windfall: "money",
  missed: "warning"
}

const comingUp = (h: HtmlBuilder<Message>, props: PageProps): Html =>
  Section(h, {
    look: props.look,
    title: "Coming up",
    children: [
      Timeline(h, {
        label: "Coming up",
        children: props.milestones.map((milestone) =>
          TimelineItem(h, {
            date: shortDay(milestone.day, props.today),
            tone: tones[milestone.kind],
            title: milestone.title,
            detail: milestone.detail
          })
        )
      })
    ]
  })

const notYet = (h: HtmlBuilder<Message>, props: PageProps, spaced: boolean): ReadonlyArray<Html> =>
  props.waiting.length === 0
    ? []
    : [
        Section(h, {
          look: props.look,
          title: "Not in the next three years",
          spaced,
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

const overview = (h: HtmlBuilder<Message>, props: PageProps): ReadonlyArray<Html> =>
  props.layout === "wide"
    ? [
        Columns(h, {
          template: "minmax(0, 3fr) minmax(320px, 2fr)",
          gap: 40,
          children: [comingUp(h, props), Stack(h, { gap: 0, children: notYet(h, props, false) })]
        })
      ]
    : [comingUp(h, props), ...notYet(h, props, true)]

const dayBlock = (h: HtmlBuilder<Message>, props: PageProps, entry: PlanDay, first: boolean, marked = true): Html =>
  DayBlock(h, {
    date: shortDay(entry.day, props.today),
    cash: `Left ${money(entry.cash)}`,
    first,
    selected: marked && Option.contains(props.ui.selected, entry.day),
    children: entry.events.map((event) => EventLine(h, shown(event)))
  })

const timeline = (h: HtmlBuilder<Message>, props: PageProps, days: ReadonlyArray<PlanDay>): ReadonlyArray<Html> =>
  byMonth(days).flatMap((group) => [
    MonthDivider(h, { name: monthName(group.month) }),
    ...group.days.map((entry, index) => dayBlock(h, props, entry, index === 0))
  ])

const calendar = (h: HtmlBuilder<Message>, props: PageProps, roomy: boolean): Html => {
  const month = shownMonth(props.ui, props.today)

  return Stack(h, {
    gap: 0,
    children: [
      MonthNav(h, {
        name: monthName(month),
        onPrevious: Message.MovedMonth({ from: month, by: -1 }),
        onNext: Message.MovedMonth({ from: month, by: 1 })
      }),
      CalendarGrid(h, {
        label: monthName(month),
        children: monthGrid(month, props.days)
          .flat()
          .map((cell) =>
            CalendarCell(h, {
              number: Number(cell.day.slice(8, 10)),
              label: `${shortDay(cell.day, props.today)}, ${cell.events.length} ${cell.events.length === 1 ? "event" : "events"}`,
              inMonth: cell.inMonth,
              today: cell.day === props.today,
              selected: Option.contains(props.ui.selected, cell.day),
              roomy,
              onSelect: Message.SelectedDay({ day: cell.day }),
              children: CellEvents(h, {
                roomy,
                amounts: props.layout === "wide",
                events: cell.events.map((event) => {
                  const display = shown(event)

                  return { tone: display.tone, label: display.label, amount: display.brief }
                })
              })
            })
          )
      })
    ]
  })
}

const selectedDay = (h: HtmlBuilder<Message>, props: PageProps): ReadonlyArray<Html> =>
  Option.match(props.ui.selected, {
    onNone: () => [Hint(h, { text: "Pick a day to see where the money goes." })],
    onSome: (day: Day) => {
      const entry = props.days.find((each) => each.day === day)

      return entry === undefined
        ? [Hint(h, { text: `Nothing happens on ${shortDay(day, props.today)}.` })]
        : [dayBlock(h, props, entry, true, false)]
    }
  })

const inMonth = (props: PageProps): ReadonlyArray<PlanDay> => {
  const month = shownMonth(props.ui, props.today).slice(0, 7)

  return props.days.filter((entry) => entry.day.startsWith(month))
}

const tabs = (h: HtmlBuilder<Message>, props: PageProps): Html =>
  Stack(h, { direction: "row", children: [segmented(h, props)] })

const segmented = (h: HtmlBuilder<Message>, props: PageProps): Html =>
  Segmented(h, {
    look: props.look,
    label: "Plan view",
    options: [
      { value: "overview", label: "Overview" },
      { value: "timeline", label: "Timeline" },
      { value: "calendar", label: "Calendar" }
    ],
    selected: props.ui.view,
    onChoose: (view: View) => Message.ChoseView({ view })
  })

const narrow = (h: HtmlBuilder<Message>, props: PageProps): ReadonlyArray<Html> => {
  if (props.ui.view === "overview") return overview(h, props)
  if (props.ui.view === "timeline") return [Stack(h, { gap: 0, children: timeline(h, props, props.days) })]

  return [calendar(h, props, props.layout === "medium"), ...selectedDay(h, props)]
}

const wide = (h: HtmlBuilder<Message>, props: PageProps): ReadonlyArray<Html> => {
  if (props.ui.view === "overview") return overview(h, props)
  if (props.ui.view === "timeline")
    return [
      Columns(h, {
        template: "minmax(0, 3fr) minmax(320px, 2fr)",
        gap: 40,
        children: [Stack(h, { gap: 0, children: timeline(h, props, props.days) }), comingUp(h, props)]
      })
    ]

  return [
    Columns(h, {
      template: "minmax(0, 2fr) minmax(320px, 1fr)",
      gap: 28,
      children: [calendar(h, props, true), Stack(h, { gap: 0, children: timeline(h, props, inMonth(props)) })]
    })
  ]
}

export const page = (props: PageProps, h: HtmlBuilder<Message>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Plan" }),
      ...(props.started
        ? [
            Stack(h, {
              gap: 18,
              children: [tabs(h, props), ...(props.layout === "wide" ? wide(h, props) : narrow(h, props))]
            })
          ]
        : [
            EmptyState(h, {
              title: "Nothing planned yet",
              text: "Your paycheques, bills and wishes will appear here as a timeline once they are set up."
            })
          ])
    ]
  })

export const view = defineView<PageProps, Message>(page)
