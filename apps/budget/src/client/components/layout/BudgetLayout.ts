import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  layout: { display: "flex", height: "100%", minHeight: 0, backgroundColor: colors.bg },
  main: { flex: 1, minWidth: 0, height: "100%", overflow: "auto" }
})

export type BudgetLayoutProps = { readonly sidebar: Html; readonly main: Html }

export const BudgetLayout = <M>(h: HtmlBuilder<M>, props: BudgetLayoutProps): Html =>
  h.div(sx(h, styles.layout), [props.sidebar, h.main(sx(h, styles.main), [props.main])])
