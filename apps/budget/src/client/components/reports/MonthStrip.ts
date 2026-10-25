import * as stylex from "@stylexjs/stylex"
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
  on: { color: colors.ink, fontWeight: 700, backgroundColor: colors.railHover },
  first: { alignItems: "flex-start" },
  year: { fontSize: "9px", color: colors.inkFaint }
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
        [h.span([], [month.label]), ...(month.year === "" ? [] : [" ", h.span(sx(h, styles.year), [month.year])])]
      )
    )
  )
