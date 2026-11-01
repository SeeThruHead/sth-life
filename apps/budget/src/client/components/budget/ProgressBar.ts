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
  spent: {
    backgroundImage: `repeating-linear-gradient(45deg, ${colors.sage} 0, ${colors.sage} 4px, transparent 4px, transparent 8px)`
  },
  over: {
    backgroundImage: `repeating-linear-gradient(45deg, ${colors.clay} 0, ${colors.clay} 4px, transparent 4px, transparent 8px)`
  },
  fadedSpent: {
    backgroundImage: `repeating-linear-gradient(45deg, color-mix(in srgb, ${colors.sage} 45%, transparent) 0, color-mix(in srgb, ${colors.sage} 45%, transparent) 4px, transparent 4px, transparent 8px)`
  },
  fadedOver: {
    backgroundImage: `repeating-linear-gradient(45deg, color-mix(in srgb, ${colors.clay} 55%, transparent) 0, color-mix(in srgb, ${colors.clay} 55%, transparent) 4px, transparent 4px, transparent 8px)`
  },
  fineSpent: {
    backgroundImage: `repeating-linear-gradient(45deg, ${colors.sage} 0, ${colors.sage} 1.5px, transparent 1.5px, transparent 5px)`
  },
  fineOver: {
    backgroundImage: `repeating-linear-gradient(45deg, ${colors.clay} 0, ${colors.clay} 1.5px, transparent 1.5px, transparent 5px)`
  },
  tintSpent: { backgroundColor: `color-mix(in srgb, ${colors.sage} 35%, transparent)` },
  tintOver: { backgroundColor: `color-mix(in srgb, ${colors.clay} 70%, transparent)` },
  softSpent: {
    backgroundImage: `repeating-linear-gradient(45deg, color-mix(in srgb, ${colors.sage} 45%, transparent) 0, color-mix(in srgb, ${colors.sage} 45%, transparent) 6px, color-mix(in srgb, ${colors.sage} 25%, transparent) 6px, color-mix(in srgb, ${colors.sage} 25%, transparent) 12px)`
  },
  softOver: {
    backgroundImage: `repeating-linear-gradient(45deg, color-mix(in srgb, ${colors.clay} 75%, transparent) 0, color-mix(in srgb, ${colors.clay} 75%, transparent) 6px, color-mix(in srgb, ${colors.clay} 50%, transparent) 6px, color-mix(in srgb, ${colors.clay} 50%, transparent) 12px)`
  },
  dotsSpent: {
    backgroundImage: `radial-gradient(circle, ${colors.sage} 1.2px, transparent 1.5px)`,
    backgroundSize: "5px 5px",
    backgroundPosition: "0 0"
  },
  dotsOver: {
    backgroundImage: `radial-gradient(circle, ${colors.clay} 1.2px, transparent 1.5px)`,
    backgroundSize: "5px 5px",
    backgroundPosition: "0 0"
  }
})

export type Progress = { readonly left: number; readonly spent: number; readonly over: number }

export type StripeLook = "stripes" | "faded" | "fine" | "tint" | "soft" | "dots"

export const stripeLooks: ReadonlyArray<StripeLook> = ["stripes", "faded", "fine", "tint", "soft", "dots"]

const looks: Record<StripeLook, { readonly spent: stylex.StyleXStyles; readonly over: stylex.StyleXStyles }> = {
  stripes: { spent: styles.spent, over: styles.over },
  faded: { spent: styles.fadedSpent, over: styles.fadedOver },
  fine: { spent: styles.fineSpent, over: styles.fineOver },
  tint: { spent: styles.tintSpent, over: styles.tintOver },
  soft: { spent: styles.softSpent, over: styles.softOver },
  dots: { spent: styles.dotsSpent, over: styles.dotsOver }
}

const part = <M>(h: HtmlBuilder<M>, share: number, style: stylex.StyleXStyles, name: string): ReadonlyArray<Html> =>
  share > 0
    ? [h.span([...sxv(h, { "--share": `${share * 100}%` }, styles.part, style), h.DataAttribute("part", name)], [])]
    : []

export const ProgressBar = <M>(h: HtmlBuilder<M>, props: Progress, look: StripeLook = "stripes"): Html =>
  h.span(sx(h, styles.track), [
    ...part(h, props.left, styles.left, "left"),
    ...part(h, props.spent, looks[look].spent, "spent"),
    ...part(h, props.over, looks[look].over, "over")
  ])
