import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import * as Form from "@sth-life/framework/Form.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { Select } from "@sth-life/framework/client/components/controls/Select.ts"
import type { SelectOption } from "@sth-life/framework/client/components/controls/Select.ts"
import { SmallButton } from "../controls/SmallButton.ts"

const styles = stylex.create({
  editor: { display: "flex", flexDirection: "column", gap: "4px" },
  label: { marginTop: "10px", fontSize: "13px", fontWeight: 650 },
  input: {
    width: "100%",
    height: "34px",
    paddingInline: "10px",
    boxSizing: "border-box",
    borderRadius: "10px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "14px",
    fontVariantNumeric: "tabular-nums",
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "1px" }
  },
  invalid: { borderColor: colors.clay },
  money: { display: "flex", alignItems: "center", gap: "6px", color: colors.inkSoft },
  error: { margin: 0, fontSize: "12px", color: colors.clay },
  actions: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px" },
  end: { display: "flex", gap: "6px" }
})

export type TargetKind = "Weekly" | "Monthly" | "Yearly" | "Custom"

export type TargetEditorProps<M, Next, Behavior> = {
  readonly look: Look
  readonly kind: TargetKind
  readonly amount: Form.Text
  readonly weekday: number
  readonly dueDay: number
  readonly date: Form.Text
  readonly next: Next
  readonly nextLabel: string
  readonly nextOptions: ReadonlyArray<SelectOption<Next>>
  readonly behavior: Behavior
  readonly behaviorOptions: ReadonlyArray<SelectOption<Behavior>>
  readonly canDelete: boolean
  readonly saving: boolean
  readonly messages: {
    readonly kind: (kind: TargetKind) => M
    readonly amount: (text: string) => M
    readonly leftAmount: M
    readonly weekday: (weekday: number) => M
    readonly dueDay: (dueDay: number) => M
    readonly date: (text: string) => M
    readonly next: (next: Next) => M
    readonly behavior: (behavior: Behavior) => M
    readonly save: M
    readonly cancel: M
    readonly remove: M
  }
}

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

const ordinal = (day: number): string => {
  const tens = day % 100

  if (tens >= 11 && tens <= 13) return `${day}th`
  const suffix = ["th", "st", "nd", "rd"][day % 10] ?? "th"

  return `${day}${suffix}`
}

const dueDays: ReadonlyArray<SelectOption<number>> = [
  { value: 0, label: "Last Day of Month" },
  ...Array.from({ length: 31 }, (_, index) => ({ value: index + 1, label: ordinal(index + 1) }))
]

const errors = <M>(h: HtmlBuilder<M>, field: Form.Text): ReadonlyArray<Html> =>
  Form.errors(field).map((text) => h.p([...sx(h, styles.error), h.Role("alert")], [text]))

const label = <M>(h: HtmlBuilder<M>, text: string): Html => h.div(sx(h, styles.label), [text])

const amount = <M, N, B>(h: HtmlBuilder<M>, props: TargetEditorProps<M, N, B>, title: string): ReadonlyArray<Html> => [
  label(h, title),
  h.div(sx(h, styles.money), [
    "$",
    h.input([
      ...sx(h, styles.input, props.amount._tag === "Invalid" && styles.invalid),
      h.AriaLabel("Target amount"),
      h.Placeholder("0.00"),
      h.Value(props.amount.value),
      h.OnInput(props.messages.amount),
      h.OnBlur(props.messages.leftAmount)
    ])
  ]),
  ...errors(h, props.amount)
]

const nextChoice = <M, N, B>(h: HtmlBuilder<M>, props: TargetEditorProps<M, N, B>): ReadonlyArray<Html> => [
  label(h, props.nextLabel),
  Select(h, { label: props.nextLabel, options: props.nextOptions, selected: props.next, onChoose: props.messages.next })
]

const fields = <M, N, B>(h: HtmlBuilder<M>, props: TargetEditorProps<M, N, B>): ReadonlyArray<Html> => {
  switch (props.kind) {
    case "Weekly":
      return [
        ...amount(h, props, "I need"),
        label(h, "Every"),
        Select(h, {
          label: "Day of week",
          options: weekdays.map((name, index) => ({ value: index, label: name })),
          selected: props.weekday,
          onChoose: props.messages.weekday
        }),
        ...nextChoice(h, props)
      ]
    case "Monthly":
      return [
        ...amount(h, props, "I need"),
        label(h, "By"),
        Select(h, { label: "Day of month", options: dueDays, selected: props.dueDay, onChoose: props.messages.dueDay }),
        ...nextChoice(h, props)
      ]
    case "Yearly":
      return [
        ...amount(h, props, "I need"),
        label(h, "By"),
        h.input([
          ...sx(h, styles.input, props.date._tag === "Invalid" && styles.invalid),
          h.Type("date"),
          h.AriaLabel("Target date"),
          h.Value(props.date.value),
          h.OnInput(props.messages.date)
        ]),
        ...errors(h, props.date),
        ...nextChoice(h, props)
      ]
    case "Custom":
      return [
        ...amount(h, props, "Amount"),
        label(h, "I want to"),
        Select(h, {
          label: "Custom behavior",
          options: props.behaviorOptions,
          selected: props.behavior,
          onChoose: props.messages.behavior
        })
      ]
  }
}

export const TargetEditor = <M, N, B>(h: HtmlBuilder<M>, props: TargetEditorProps<M, N, B>): Html =>
  h.div(sx(h, styles.editor), [
    Segmented(h, {
      look: props.look,
      label: "Target kind",
      wide: true,
      options: [
        { value: "Weekly", label: "Weekly" },
        { value: "Monthly", label: "Monthly" },
        { value: "Yearly", label: "Yearly" },
        { value: "Custom", label: "Custom" }
      ],
      selected: props.kind,
      onChoose: props.messages.kind
    }),
    ...fields(h, props),
    h.div(sx(h, styles.actions), [
      h.div(
        [],
        props.canDelete
          ? [SmallButton(h, { label: "Delete", icon: "trash", tone: "danger", onPress: props.messages.remove })]
          : []
      ),
      h.div(sx(h, styles.end), [
        SmallButton(h, { label: "Cancel", tone: "quiet", onPress: props.messages.cancel }),
        SmallButton(h, {
          label: props.saving ? "Saving…" : "Save Target",
          tone: "primary",
          onPress: props.messages.save,
          disabled: props.saving
        })
      ])
    ])
  ])
