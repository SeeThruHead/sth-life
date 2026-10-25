import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const pulse = stylex.keyframes({ "0%": { opacity: 1 }, "50%": { opacity: 0.55 }, "100%": { opacity: 1 } })

const styles = stylex.create({
  list: { display: "flex", flexDirection: "column", gap: "8px", padding: "12px" },
  bar: {
    height: "44px",
    borderRadius: "12px",
    backgroundColor: colors.empty,
    animationName: pulse,
    animationDuration: "1.4s",
    animationIterationCount: "infinite"
  },
  inset: { marginLeft: "24px" },
  gap: { marginTop: "8px" }
})

const shape = [false, true, true, false, true, true] as const

export const BudgetSkeleton = <M>(h: HtmlBuilder<M>): Html =>
  h.div(
    [...sx(h, styles.list), h.Role("status"), h.AriaLabel("Loading the budget")],
    shape.map((inset, index) => h.div(sx(h, styles.bar, inset && styles.inset, index === 3 && styles.gap), []))
  )
