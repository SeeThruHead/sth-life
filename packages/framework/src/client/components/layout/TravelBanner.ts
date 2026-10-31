import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  banner: {
    position: "fixed",
    left: "16px",
    bottom: { default: "16px", "@media (max-width: 959px)": "96px" },
    zIndex: 20,
    paddingBlock: "6px",
    paddingInline: "14px",
    borderRadius: "999px",
    backgroundColor: colors.clay,
    color: colors.accentInk,
    boxShadow: colors.shadow,
    fontSize: "13px",
    fontWeight: 700,
    whiteSpace: "nowrap",
    pointerEvents: "none"
  }
})

export type TravelBannerProps = { readonly day: string }

export const TravelBanner = <M>(h: HtmlBuilder<M>, props: TravelBannerProps): Html =>
  h.div([...sx(h, styles.banner), h.Role("status")], [`Time travel: it's ${props.day}`])
