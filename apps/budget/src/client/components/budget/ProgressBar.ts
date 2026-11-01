import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  track: {
    display: "flex",
    width: "100%",
    height: "5px",
    borderRadius: "999px",
    overflow: "hidden",
    backgroundColor: colors.empty
  },
  part: { height: "100%", flexShrink: 0, width: "var(--share)" },
  left: { backgroundColor: colors.sage },
  spent: { backgroundColor: `color-mix(in srgb, ${colors.sage} 35%, transparent)` },
  over: { backgroundColor: `color-mix(in srgb, ${colors.clay} 70%, transparent)` }
})

export type Progress = { readonly left: number; readonly spent: number; readonly over: number }

const part = <M>(h: HtmlBuilder<M>, share: number, style: stylex.StyleXStyles, name: string): ReadonlyArray<Html> =>
  share > 0
    ? [h.span([...sxv(h, { "--share": `${share * 100}%` }, styles.part, style), h.DataAttribute("part", name)], [])]
    : []

export const ProgressBar = <M>(h: HtmlBuilder<M>, props: Progress): Html =>
  h.span(sx(h, styles.track), [
    ...part(h, props.left, styles.left, "left"),
    ...part(h, props.spent, styles.spent, "spent"),
    ...part(h, props.over, styles.over, "over")
  ])
