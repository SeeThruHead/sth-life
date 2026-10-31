import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  layout: { display: "flex", height: "100%", minHeight: 0, backgroundColor: colors.bg },
  column: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", height: "100%" },
  main: { flex: 1, minWidth: 0, minHeight: 0, overflow: "auto" }
})

export type BudgetLayoutProps = { readonly sidebar: Html; readonly main: Html; readonly banner?: Html }

export const BudgetLayout = <M>(h: HtmlBuilder<M>, props: BudgetLayoutProps): Html =>
  h.div(sx(h, styles.layout), [
    props.sidebar,
    h.div(sx(h, styles.column), [
      ...(props.banner === undefined ? [] : [props.banner]),
      h.main(sx(h, styles.main), [props.main])
    ])
  ])
