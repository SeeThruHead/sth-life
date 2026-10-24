import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  screen: {
    position: "relative",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody,
    letterSpacing: shape.tracking,
    minHeight: "100%",
    paddingBlock: "20px 28px",
    paddingInline: "18px",
    boxSizing: "border-box",
    WebkitFontSmoothing: "antialiased"
  },
  fill: { height: "100%", minHeight: 0, display: "flex", flexDirection: "column", paddingBlock: "14px 0" }
})

export type ScreenProps = { readonly fill?: boolean; readonly children: ReadonlyArray<Html> }

export const Screen = <M>(h: HtmlBuilder<M>, props: ScreenProps): Html =>
  h.div(sx(h, styles.screen, props.fill === true && styles.fill), props.children)
