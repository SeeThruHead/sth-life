import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  title: {
    fontFamily: shape.fontDisplay,
    fontSize: "30px",
    fontWeight: shape.displayWeight,
    margin: "0 0 18px",
    lineHeight: 1.1
  },
  crispTitle: { fontSize: "20px", letterSpacing: "-0.02em" }
})

export type PageHeaderProps = { readonly look: Look; readonly title: string }

export const PageHeader = <M>(h: HtmlBuilder<M>, props: PageHeaderProps): Html =>
  h.h1(sx(h, styles.title, props.look === "crisp" && styles.crispTitle), [props.title])
