import type { Html, HtmlBuilder } from "foldkit/html"
import { Card } from "../../components/layout/Card.ts"
import { EmptyState } from "../../components/layout/EmptyState.ts"
import { PageHeader } from "../../components/layout/PageHeader.ts"
import { Screen } from "../../components/layout/Screen.ts"
import { Section } from "../../components/layout/Section.ts"
import { Timeline, TimelineItem } from "../../components/plan/Timeline.ts"
import type { Tone } from "../../components/plan/Timeline.ts"
import { SettingRow, SettingText } from "../../components/settings/SettingRow.ts"
import { shortDay } from "../../lib/format.ts"
import type { MilestoneKind, Props } from "./props.ts"

export type { Props } from "./props.ts"

const tones: { readonly [kind in MilestoneKind]: Tone } = {
  funded: "wish",
  payoff: "celebrate",
  stops: "ends",
  windfall: "money",
  missed: "warning"
}

const coming = <M>(h: HtmlBuilder<M>, props: Props): Html =>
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

const waiting = <M>(h: HtmlBuilder<M>, props: Props): ReadonlyArray<Html> =>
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

export const page = <M>(props: Props, h: HtmlBuilder<M>): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Plan" }),
      ...(props.started
        ? [coming(h, props), ...waiting(h, props)]
        : [
            EmptyState(h, {
              title: "Nothing planned yet",
              text: "Your paycheques, bills and wishes will appear here as a timeline once they are set up."
            })
          ])
    ]
  })
