import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Field, FieldLine, FieldNote } from "@sth-life/framework/client/components/controls/Field.ts"
import { TextControl } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { RewardState, WeekLine } from "../../pages/habits/reward.ts"

const styles = stylex.create({
  weeks: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "6px" },
  week: { display: "flex", flexDirection: "column", gap: "2px", fontSize: "14px" },
  when: { fontSize: "12px", fontWeight: 700, color: colors.inkSoft }
})

export type RewardFieldProps<M> = {
  readonly state: RewardState
  readonly onSetUp: M
  readonly onEdit: M
  readonly onChange: (value: string) => M
  readonly onLeave: M
  readonly onSave: M
  readonly onCancel: M
  readonly onStop: M
}

const explained =
  "Hold back money from Wish Farm's treat each week. A perfect week gives it back; any other week it goes to your saving."

const weeks = <M>(h: HtmlBuilder<M>, lines: ReadonlyArray<WeekLine>): ReadonlyArray<Html> =>
  lines.length === 0
    ? [FieldNote(h, { text: "The first week is being set up." })]
    : [
        h.ul(
          [...sx(h, styles.weeks), h.AriaLabel("Reward weeks")],
          lines.map((line) => h.li(sx(h, styles.week), [h.span(sx(h, styles.when), [line.label]), line.text]))
        )
      ]

const body = <M>(h: HtmlBuilder<M>, props: RewardFieldProps<M>): ReadonlyArray<Html> => {
  const state = props.state

  if (state._tag === "Unavailable") return [FieldNote(h, { text: state.reason })]

  if (state._tag === "Off")
    return [
      FieldNote(h, { text: explained }),
      FieldLine(h, {
        text: "No reward on this habit",
        control: Button(h, { label: "Set up a reward", onPress: props.onSetUp, tone: "quiet" })
      })
    ]

  if (state._tag === "Editing")
    return [
      FieldNote(h, { text: explained }),
      ...TextControl(h, {
        inputLabel: "Amount held back each week, in dollars",
        field: state.draft.amount,
        placeholder: "100",
        onChange: props.onChange,
        onLeave: props.onLeave
      }),
      Stack(h, {
        direction: "row",
        children: [
          Button(h, { label: state.draft.rewardId === null ? "Start reward" : "Save amount", onPress: props.onSave }),
          Button(h, { label: "Cancel", onPress: props.onCancel, tone: "quiet" })
        ]
      })
    ]

  return [
    FieldLine(h, {
      text: `${state.amount} held back each week`,
      control: Stack(h, {
        direction: "row",
        children: [
          Button(h, { label: "Change", onPress: props.onEdit, tone: "quiet" }),
          Button(h, { label: "Stop", onPress: props.onStop, tone: "danger" })
        ]
      })
    }),
    ...weeks(h, state.weeks)
  ]
}

export const RewardField = <M>(h: HtmlBuilder<M>, props: RewardFieldProps<M>): Html =>
  Field(h, { label: "Reward", children: body(h, props) })
