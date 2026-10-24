import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  bar: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", paddingBottom: "8px" },
  start: { display: "flex", alignItems: "center", gap: "16px", minWidth: 0 },
  title: {
    fontFamily: shape.fontDisplay,
    fontSize: "20px",
    fontWeight: shape.displayWeight,
    lineHeight: 1.1,
    margin: 0
  }
})

export type ToolbarProps = {
  readonly title: string
  readonly start: ReadonlyArray<Html>
  readonly end: ReadonlyArray<Html>
}

export const Toolbar = <M>(h: HtmlBuilder<M>, props: ToolbarProps): Html =>
  h.div(sx(h, styles.bar), [
    h.div(sx(h, styles.start), [h.h1(sx(h, styles.title), [props.title]), ...props.start]),
    h.div([], props.end)
  ])
