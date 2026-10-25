import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  page: { display: "flex", flexDirection: "column", height: "100%", minHeight: 0, backgroundColor: colors.surface }
})

export type AccountShellProps = {
  readonly header: Html
  readonly toolbar: Html
  readonly register: Html
  readonly menu: ReadonlyArray<Html>
}

export const AccountShell = <M>(h: HtmlBuilder<M>, props: AccountShellProps): Html =>
  h.div(sx(h, styles.page), [props.header, props.toolbar, props.register, ...props.menu])
