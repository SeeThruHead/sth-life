import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Icon } from "../icons/Icon.ts"
import type { IconName } from "../icons/Icon.ts"

export type BadgeState = "funded" | "underfunded" | "overspent" | "zero"

const styles = stylex.create({
  badge: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: "4px",
    minWidth: "64px",
    paddingBlock: "2px",
    paddingInline: "9px",
    borderRadius: "999px",
    fontSize: "14px",
    fontWeight: 650,
    lineHeight: 1.4,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap"
  },
  funded: { backgroundColor: `color-mix(in srgb, ${colors.sage} 20%, transparent)`, color: colors.sage },
  underfunded: { backgroundColor: `color-mix(in srgb, ${colors.sand} 24%, transparent)`, color: colors.sand },
  overspent: { backgroundColor: `color-mix(in srgb, ${colors.clay} 20%, transparent)`, color: colors.clay },
  zero: { backgroundColor: colors.empty, color: colors.inkFaint }
})

const icons: { readonly [state in BadgeState]: IconName | null } = {
  funded: "check",
  underfunded: "alertTriangle",
  overspent: "exclamationCircle",
  zero: null
}

export type AvailableBadgeProps = { readonly state: BadgeState; readonly amount: string }

export const AvailableBadge = <M>(h: HtmlBuilder<M>, props: AvailableBadgeProps): Html => {
  const icon = icons[props.state]

  return h.span(sx(h, styles.badge, styles[props.state]), [
    ...(icon === null ? [] : [Icon(h, { name: icon, size: 14, stroke: 2.5 })]),
    props.amount
  ])
}
