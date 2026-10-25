import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  stats: { display: "flex", flexWrap: "wrap", gap: "8px 24px", alignItems: "flex-end" },
  stat: { display: "flex", flexDirection: "column", gap: "2px", fontVariantNumeric: "tabular-nums" },
  label: {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint
  },
  value: { fontSize: "18px", fontWeight: 700 },
  headline: { fontSize: "24px", fontWeight: 800 },
  negative: { color: colors.clay },
  positive: { color: colors.sage }
})

export type Tone = "plain" | "negative" | "positive"

export type StatProps = {
  readonly label: string
  readonly value: string
  readonly headline: boolean
  readonly tone: Tone
}

const tones = { plain: null, negative: styles.negative, positive: styles.positive }

export const Stat = <M>(h: HtmlBuilder<M>, props: StatProps): Html =>
  h.div(sx(h, styles.stat), [
    h.span(sx(h, styles.label), [props.label]),
    h.span(sx(h, styles.value, props.headline && styles.headline, tones[props.tone]), [props.value])
  ])

export const Stats = <M>(h: HtmlBuilder<M>, children: ReadonlyArray<Html>): Html => h.div(sx(h, styles.stats), children)
