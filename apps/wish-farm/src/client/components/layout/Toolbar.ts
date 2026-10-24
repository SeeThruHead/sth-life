import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"

const styles = stylex.create({
  bar: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "6px" }
})

export type ToolbarProps = { readonly start: ReadonlyArray<Html>; readonly end: ReadonlyArray<Html> }

export const Toolbar = <M>(h: HtmlBuilder<M>, props: ToolbarProps): Html =>
  h.div(sx(h, styles.bar), [h.div([], props.start), h.div([], props.end)])
