import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"

const styles = stylex.create({
  row: { display: "flex", flexDirection: "column", gap: "12px", paddingInline: "18px", paddingBlock: "8px 24px" }
})

export type SlotRowProps = { readonly children: ReadonlyArray<Html> }

export const SlotRow = <M>(h: HtmlBuilder<M>, props: SlotRowProps): Html => h.div(sx(h, styles.row), props.children)
