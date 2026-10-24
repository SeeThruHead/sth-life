import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({ hint: { fontSize: "15px", color: colors.inkSoft, margin: "14px 4px" } })

export type HintProps = { readonly text: string }

export const Hint = <M>(h: HtmlBuilder<M>, props: HintProps): Html => h.p(sx(h, styles.hint), [props.text])
