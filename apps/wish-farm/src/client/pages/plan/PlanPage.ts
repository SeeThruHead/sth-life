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
import { DaySheet } from "../../components/plan/Days.ts"
import { Feed, FeedHead, FeedItem, FeedLine, FeedNote, Shares } from "../../components/plan/Feed.ts"
import type { FeedTone } from "../../components/plan/Feed.ts"
import { Panes, ScrollLock } from "../../components/plan/Panes.ts"
import { SettingRow, SettingText } from "@sth-life/framework/client/components/settings/SettingRow.ts"
import { Select } from "@sth-life/framework/client/components/controls/Select.ts"
import { money, shortDay } from "../../lib/format.ts"
import { calendarMonths, monthGrid, monthName, totalsOf } from "./days.ts"
import { freedText, onDay, progressOf, titleOf } from "./feed.ts"
import type { Entry, Share } from "./feed.ts"
import { shown } from "./props.ts"
import { rewardRows } from "./rewards.ts"
import type { PageProps } from "./props.ts"
import { Message, shownView } from "./update.ts"
import type { View } from "./update.ts"

export type { PageProps as Props } from "./props.ts"

type H = HtmlBuilder<Message>

const tones: { readonly [tag in Entry["_tag"]]: FeedTone } = {
  Payday: "pay",
  Saved: "save",
  Ends: "ends",
  Missed: "warning"
}

const shares = (h: H, entry: { readonly shares: ReadonlyArray<Share> }): ReadonlyArray<Html> =>
  entry.shares.length === 0
    ? []
    : [
        Shares(h, {
          label: "To your wishes",
          shares: entry.shares.map((share) => ({
            amount: money(share.amount),
            name: share.label,
            after: progressOf(share),
            full: share.full
          }))
        })
      ]

const payday = (h: H, entry: Extract<Entry, { readonly _tag: "Payday" }>): ReadonlyArray<Html> => {
  const total = entry.earned.reduce((sum, earning) => sum + earning.amount, 0)

  return [
    FeedHead(h, { title: titleOf(entry.earned), amount: `+${money(total)}` }),
    ...(entry.earned.length === 1
      ? []
      : entry.earned.map((earning) => FeedLine(h, { label: earning.label, amount: `+${money(earning.amount)}` }))),
    ...(entry.expenses === null
      ? []
      : [FeedLine(h, { label: "Expenses before the next payday", amount: `−${money(entry.expenses)}` })]),
    ...(entry.shares.length === 0 ? [FeedNote(h, { text: "Nothing left over for wishes this time" })] : []),
    ...shares(h, entry)
  ]
}

const body = (h: H, entry: Entry): ReadonlyArray<Html> => {
  if (entry._tag === "Payday") return payday(h, entry)

  if (entry._tag === "Saved") return [FeedHead(h, { title: "From cash on hand" }), ...shares(h, entry)]

  if (entry._tag === "Missed")
    return [FeedHead(h, { title: entry.label }), FeedNote(h, { text: "Won't be ready by its deadline" })]

  return [FeedHead(h, { title: `${entry.label} ends` }), FeedNote(h, { text: freedText(entry) })]
}

const feedOf = (h: H, props: PageProps, entries: ReadonlyArray<Entry>): Html =>
  Feed(h, {
    label: "Wish Farm timeline",
    children: entries.map((entry, index) =>
      FeedItem(h, {
        day: entry.day,
        date: shortDay(entry.day, props.today),
        tone: tones[entry._tag],
        first: index === 0,
        last: index === entries.length - 1,
        children: body(h, entry)
      })
    )
  })

const inLine = {
  label: "After next month's bills, money you add fills these from the top",
  hint: "Each time, it's shared between the next treat and the next saving. No pay is planned, so there are no dates: add your pay, or what you make on average, in Setup to see when each one fills."
}

const waitingRows = (h: H, props: PageProps): ReadonlyArray<Html> =>
  props.waiting.map((wish, index) =>
    SettingRow(h, {
      first: props.projected && index === 0,
      children: [
        SettingText(h, {
          label: props.projected ? wish.name : `${index + 1}. ${wish.name}`,
          hint: `${money(wish.left)} to go`
        })
      ]
    })
  )

const notYet = (h: H, props: PageProps): ReadonlyArray<Html> =>
  props.waiting.length === 0
    ? []
    : [
        Section(h, {
          look: props.look,
          title: props.projected ? "Not in the next three years" : "Next in line",
          spaced: true,
          children: [
            Card(h, {
              look: props.look,
              children: [
                ...(props.projected ? [] : [SettingRow(h, { first: true, children: [SettingText(h, inLine)] })]),
                ...waitingRows(h, props)
              ]
            })
          ]
        })
      ]

const rowsCard = (h: H, props: PageProps, title: string, rows: ReadonlyArray<Html>): ReadonlyArray<Html> =>
  rows.length === 0
    ? []
    : [Section(h, { look: props.look, title, spaced: true, children: [Card(h, { look: props.look, children: rows })] })]

const unmatched = (h: H, props: PageProps): ReadonlyArray<Html> =>
  rowsCard(
    h,
    props,
    "Tagged in YNAB, not matched",
    props.unmatched.map((each, index) =>
      SettingRow(h, {
        first: index === 0,
        children: [
          SettingText(h, { label: each.memo, hint: each.detail }),
          Select(h, {
            label: `Which wish was ${each.memo} for?`,
            options: [{ value: "", label: "Which wish?" }, ...props.wishChoices],
            selected: "",
            onChoose: (wishId) => Message.PickedWish({ lineId: each.lineId, wishId })
          })
        ]
      })
    )
  )

const boughtEarly = (h: H, props: PageProps): ReadonlyArray<Html> =>
  rowsCard(
    h,
    props,
    "Bought early",
    props.boughtEarly.map((each, index) =>
      SettingRow(h, { first: index === 0, children: [SettingText(h, { label: each.name, hint: each.detail })] })
    )
  )

const habitRewards = (h: H, props: PageProps): ReadonlyArray<Html> =>
  rowsCard(
    h,
    props,
    "Habit rewards",
    rewardRows(props.rewards).map((each, index) =>
      SettingRow(h, { first: index === 0, children: [SettingText(h, { label: each.label, hint: each.hint })] })
    )
  )

const timeline = (h: H, props: PageProps): ReadonlyArray<Html> => [
  ...habitRewards(h, props),
  ...unmatched(h, props),
  ...boughtEarly(h, props),
  ...(props.feed.length === 0 ? [] : [feedOf(h, props, props.feed)]),
  ...notYet(h, props)
]

const cellLabel = (props: PageProps, day: Day, count: number): string =>
  `${shortDay(day, props.today)}, ${count} ${count === 1 ? "event" : "events"}`

const month = (h: H, props: PageProps, first: Day, roomy: boolean): Html => {
  const inMonth = props.days.filter((entry) => entry.day.startsWith(first.slice(0, 7)))
  const totals = totalsOf(props.feed.filter((entry) => entry.day.startsWith(first.slice(0, 7))))

  return CalendarMonth(h, {
    name: monthName(first),
    totals: { in: money(totals.in), out: money(totals.out), saved: money(totals.saved) },
    children: monthGrid(first, inMonth)
      .flat()
      .map((cell) => {
        const events = cell.events

        return cell.inMonth
          ? DayCell(h, {
              day: cell.day,
              number: Number(cell.day.slice(8, 10)),
              label: cellLabel(props, cell.day, events.length),
              today: cell.day === props.today,
              past: cell.day < props.today,
              selected: Option.contains(props.ui.selected, cell.day),
              roomy,
              onSelect: Message.SelectedDay({ day: cell.day }),
              chips: events.map((event) => {
                const display = shown(event)

                return { tone: display.tone, label: display.label, amount: display.brief }
              })
            })
          : BlankCell(h)
      })
  })
}

const calendar = (h: H, props: PageProps, roomy: boolean): ReadonlyArray<Html> => [
  WeekdayRow(h),
  ...calendarMonths(props.today, props.days).map((first) => month(h, props, first, roomy))
]

const chosen = (h: H, props: PageProps, day: Day): Html => {
  const entries = onDay(props.feed, day)

  return entries.length === 0
    ? EmptyState(h, { title: shortDay(day, props.today), text: "Nothing happens for your wishes this day." })
    : feedOf(h, props, entries)
}

const sheet = (h: H, props: PageProps): ReadonlyArray<Html> =>
  Option.match(props.ui.selected, {
    onNone: () => [],
    onSome: (day: Day) => [DaySheet(h, { onClose: Message.ClosedDay(), children: [chosen(h, props, day)] })]
  })

const tabs = (h: H, props: PageProps): Html =>
  Segmented(h, {
    look: props.look,
    label: "Plan view",
    options: [
      { value: "timeline" as const, label: "Timeline" },
      { value: "calendar" as const, label: "Calendar" }
    ],
    selected: shownView(props.ui.view),
    onChoose: (view: View) => Message.ChoseView({ view })
  })

const phone = (h: H, props: PageProps): ReadonlyArray<Html> =>
  shownView(props.ui.view) === "timeline"
    ? timeline(h, props)
    : [Stack(h, { gap: 0, children: calendar(h, props, false) }), ...sheet(h, props)]

const pane = (name: "first" | "second", label: string, children: ReadonlyArray<Html>) => ({ name, label, children })

const panes = (h: H, props: PageProps): Html =>
  Panes(h, {
    split: props.layout === "medium" ? "even" : "wide",
    together: props.ui.together,
    first: pane("first", "Calendar", calendar(h, props, props.layout === "wide")),
    second: pane("second", "Timeline", timeline(h, props))
  })

const toolbar = (h: H, props: PageProps): Html =>
  Toolbar(h, {
    title: "Plan",
    start: [tabs(h, props)],
    end:
      shownView(props.ui.view) === "calendar"
        ? [ScrollLock(h, { locked: props.ui.together, onToggle: Message.ToggledTogether() })]
        : []
  })

const empty = (h: H): Html =>
  EmptyState(h, {
    title: "Nothing planned yet",
    text: "Your paydays and wishes will appear here as a timeline once they are set up."
  })

export const page = (props: PageProps, h: H): Html => {
  const header = PageHeader(h, { look: props.look, title: "Plan" })

  if (!props.started) return Screen(h, { children: [header, empty(h)] })

  if (props.layout === "compact")
    return Screen(h, { children: [header, Stack(h, { gap: 18, children: [tabs(h, props), ...phone(h, props)] })] })

  if (shownView(props.ui.view) === "timeline")
    return Screen(h, { children: [toolbar(h, props), Stack(h, { gap: 0, children: timeline(h, props) })] })

  return Screen(h, { fill: true, children: [toolbar(h, props), panes(h, props)] })
}

export const view = defineView<PageProps, Message>(page)
