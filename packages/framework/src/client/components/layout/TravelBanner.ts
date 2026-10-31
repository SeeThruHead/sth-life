import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { Day } from "@sth-life/kernel/Day.ts"
import type { TravelChoice } from "../../../TimeTravelContract.ts"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  bar: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    paddingTop: "max(8px, env(safe-area-inset-top))",
    paddingBottom: "8px",
    paddingInline: "16px",
    backgroundColor: colors.clay,
    color: colors.accentInk
  },
  head: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    paddingBlock: 0,
    paddingInline: 0,
    borderWidth: 0,
    borderStyle: "none",
    backgroundColor: "transparent",
    color: "inherit",
    fontFamily: "inherit",
    textAlign: "left",
    cursor: "pointer"
  },
  label: { fontSize: "11px", fontWeight: 750, letterSpacing: "0.06em", textTransform: "uppercase" },
  day: { flex: 1, fontSize: "14px", fontWeight: 700 },
  change: { fontSize: "13px", fontWeight: 700, textDecoration: "underline" },
  choices: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" },
  choice: {
    appearance: "none",
    paddingBlock: "6px",
    paddingInline: "12px",
    borderWidth: 0,
    borderStyle: "none",
    borderRadius: "999px",
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  date: {
    paddingBlock: "5px",
    paddingInline: "10px",
    borderWidth: 0,
    borderStyle: "none",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "13px"
  }
})

export type TravelBannerProps<M> = {
  readonly day: string
  readonly open: boolean
  readonly choices: ReadonlyArray<TravelChoice>
  readonly earliest: Day
  readonly onToggle: M
  readonly onChoose: (to: Day) => M
  readonly onPick: (text: string) => M
}

const choices = <M>(h: HtmlBuilder<M>, props: TravelBannerProps<M>): Html =>
  h.div(sx(h, styles.choices), [
    ...props.choices.map((choice) =>
      h.button([...sx(h, styles.choice), h.Type("button"), h.OnClick(props.onChoose(choice.to))], [choice.label])
    ),
    h.input([
      ...sx(h, styles.date),
      h.Type("date"),
      h.Min(props.earliest),
      h.AriaLabel("Travel to a date"),
      h.OnChange(props.onPick)
    ])
  ])

export const TravelBanner = <M>(h: HtmlBuilder<M>, props: TravelBannerProps<M>): Html =>
  h.div(
    [...sx(h, styles.bar), h.Role("region"), h.AriaLabel(`Time travel: it's ${props.day}`)],
    [
      h.button(
        [...sx(h, styles.head), h.Type("button"), h.AriaExpanded(props.open), h.OnClick(props.onToggle)],
        [
          h.span(sx(h, styles.label), ["Time travel"]),
          h.span(sx(h, styles.day), [props.day]),
          h.span(sx(h, styles.change), [props.open ? "Close" : "Change date"])
        ]
      ),
      ...(props.open ? [choices(h, props)] : [])
    ]
  )
