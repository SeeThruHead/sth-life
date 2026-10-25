import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  header: {
    paddingBlock: "14px",
    paddingInline: "20px",
    borderBottom: `1px solid ${colors.line}`,
    backgroundColor: colors.surface,
    fontFamily: shape.fontBody,
    color: colors.ink
  },
  top: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" },
  name: {
    margin: 0,
    marginBottom: "4px",
    fontFamily: shape.fontDisplay,
    fontSize: "24px",
    fontWeight: shape.displayWeight
  },
  sums: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", fontVariantNumeric: "tabular-nums" },
  sum: { display: "inline-flex", alignItems: "center", gap: "5px" },
  amount: { fontSize: "15px", fontWeight: 650 },
  working: { fontWeight: 750 },
  label: { fontSize: "12px", color: colors.inkFaint },
  op: { color: colors.inkFaint },
  cleared: { color: colors.sage },
  uncleared: { color: colors.inkFaint }
})

export type AccountHeaderProps<M> = {
  readonly name: string
  readonly cleared: string
  readonly uncleared: string
  readonly working: string
  readonly onReconcile: M
}

export const AccountHeader = <M>(h: HtmlBuilder<M>, props: AccountHeaderProps<M>): Html =>
  h.header(sx(h, styles.header), [
    h.div(sx(h, styles.top), [
      h.h1(sx(h, styles.name), [props.name]),
      SmallButton(h, { label: "Reconcile", icon: "refresh", tone: "link", onPress: props.onReconcile })
    ]),
    h.div(sx(h, styles.sums), [
      h.span(sx(h, styles.sum), [
        h.span(sx(h, styles.cleared), [Icon(h, { name: "circleCheck", size: 15 })]),
        h.span(sx(h, styles.amount), [props.cleared]),
        h.span(sx(h, styles.label), ["Cleared"])
      ]),
      h.span(sx(h, styles.op), ["+"]),
      h.span(sx(h, styles.sum), [
        h.span(sx(h, styles.uncleared), [Icon(h, { name: "circle", size: 15 })]),
        h.span(sx(h, styles.amount), [props.uncleared]),
        h.span(sx(h, styles.label), ["Uncleared"])
      ]),
      h.span(sx(h, styles.op), ["="]),
      h.span(sx(h, styles.sum), [
        h.span(sx(h, styles.amount, styles.working), [props.working]),
        h.span(sx(h, styles.label), ["Working Balance"])
      ])
    ])
  ])
