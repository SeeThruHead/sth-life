import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  banner: {
    position: "fixed",
    left: "16px",
    bottom: { default: "16px", "@media (max-width: 959px)": "96px" },
    zIndex: 20,
    display: "flex",
    flexDirection: "column",
    gap: "2px",
    width: "228px",
    boxSizing: "border-box",
    paddingBlock: "8px",
    paddingInline: "12px",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.clay,
    color: colors.accentInk,
    boxShadow: colors.shadow,
    pointerEvents: "none"
  },
  label: { fontSize: "11px", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" },
  day: { fontSize: "13px", fontWeight: 700 }
})

export type TravelBannerProps = { readonly day: string }

export const TravelBanner = <M>(h: HtmlBuilder<M>, props: TravelBannerProps): Html =>
  h.div(
    [...sx(h, styles.banner), h.Role("status"), h.AriaLabel(`Time travel: it's ${props.day}`)],
    [h.span(sx(h, styles.label), ["Time travel"]), h.span(sx(h, styles.day), [props.day])]
  )
