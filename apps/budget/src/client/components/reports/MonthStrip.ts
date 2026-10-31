import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  months: { display: "grid", gridTemplateColumns: "repeat(var(--count), minmax(0, 1fr))" },
  month: {
    paddingBlock: "4px",
    paddingInline: 0,
    minWidth: 0,
    borderWidth: 0,
    borderRadius: "6px",
    backgroundColor: "transparent",
    color: colors.inkFaint,
    font: "inherit",
    fontSize: "10px",
    cursor: "pointer",
    whiteSpace: "nowrap",
    overflow: "visible",
    display: "flex",
    flexDirection: "column",
    alignItems: "center"
  },
  on: {
    color: colors.accent,
    fontWeight: 750,
    backgroundColor: `color-mix(in srgb, ${colors.accent} 18%, transparent)`
  },
  first: { alignItems: "flex-start" },
  label: { position: "relative", zIndex: 1 },
  year: { fontSize: "9px", color: colors.inkFaint, position: "relative", zIndex: 1 }
})

export type MonthChoice = {
  readonly label: string
  readonly year: string
  readonly name: string
  readonly selected: boolean
}

export const MonthStrip = <M>(
  h: HtmlBuilder<M>,
  months: ReadonlyArray<MonthChoice>,
  select: (index: number) => M
): Html =>
  h.div(
    [...sx(h, styles.months), h.Style({ "--count": String(months.length) }), h.Role("group"), h.AriaLabel("Months")],
    months.map((month, index) =>
      h.button(
        [
          ...sx(h, styles.month, index === 0 && styles.first, month.selected && styles.on),
          h.Type("button"),
          h.AriaPressed(month.selected ? "true" : "false"),
          h.AriaLabel(month.name),
          h.OnClick(select(index))
        ],
        [
          h.span(sx(h, styles.label), [month.label]),
          ...(month.year === "" ? [] : [" ", h.span(sx(h, styles.year), [month.year])])
        ]
      )
    )
  )

const stepStyles = stylex.create({
  steps: { display: "inline-flex", gap: "4px", alignSelf: "center" },
  step: {
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    font: "inherit",
    fontSize: "16px",
    lineHeight: 1,
    cursor: "pointer",
    ":disabled": { color: colors.inkFaint, cursor: "default", opacity: 0.5 }
  }
})

export type MonthSteps = { readonly previous: Option.Option<number>; readonly next: Option.Option<number> }

const stepButton = <M>(
  h: HtmlBuilder<M>,
  name: string,
  symbol: string,
  target: Option.Option<number>,
  select: (index: number) => M
): Html =>
  h.button(
    [
      ...sx(h, stepStyles.step),
      h.Type("button"),
      h.AriaLabel(name),
      ...Option.match(target, { onNone: () => [h.Disabled(true)], onSome: (index) => [h.OnClick(select(index))] })
    ],
    [symbol]
  )

export const MonthStepper = <M>(h: HtmlBuilder<M>, steps: MonthSteps, select: (index: number) => M): Html =>
  h.div(sx(h, stepStyles.steps), [
    stepButton(h, "Previous month", "‹", steps.previous, select),
    stepButton(h, "Next month", "›", steps.next, select)
  ])
