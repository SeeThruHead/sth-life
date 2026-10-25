import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  page: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    height: "100%",
    minHeight: 0,
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody
  },
  top: { flexShrink: 0, borderBottom: `1px solid ${colors.line}`, backgroundColor: colors.surface },
  body: { flex: 1, minHeight: 0, display: "flex" },
  main: { flex: 1, minWidth: 0, overflow: "auto", backgroundColor: colors.surface },
  side: {
    width: "360px",
    flexShrink: 0,
    overflow: "auto",
    borderLeft: `1px solid ${colors.line}`,
    backgroundColor: colors.bg
  },
  sheet: { position: "absolute", inset: 0, zIndex: 20, overflow: "auto", backgroundColor: colors.bg }
})

export type BudgetShellProps = {
  readonly header: Html
  readonly filters: Html
  readonly bar: Html
  readonly table: Html
  readonly inspector: Html
  readonly phone: boolean
  readonly selecting: boolean
}

const side = <M>(h: HtmlBuilder<M>, props: BudgetShellProps): ReadonlyArray<Html> => {
  if (!props.phone) return [h.aside([...sx(h, styles.side), h.AriaLabel("Inspector")], [props.inspector])]
  if (!props.selecting) return []

  return [
    h.div([...sx(h, styles.sheet), h.Role("dialog"), h.AriaModal(true), h.AriaLabel("Inspector")], [props.inspector])
  ]
}

export const BudgetShell = <M>(h: HtmlBuilder<M>, props: BudgetShellProps): Html =>
  h.div(sx(h, styles.page), [
    h.div(sx(h, styles.top), [props.header, props.filters]),
    h.div(sx(h, styles.body), [h.div(sx(h, styles.main), [props.bar, props.table]), ...side(h, props)])
  ])
