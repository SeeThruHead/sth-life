import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  panel: {
    backgroundColor: colors.surface,
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    padding: "22px",
    marginBlockEnd: "20px"
  }
})

export type SheetProps = { readonly label: string; readonly children: ReadonlyArray<Html> }

export const Sheet = <M>(h: HtmlBuilder<M>, props: SheetProps): Html =>
  h.div([...sx(h, styles.panel), h.Role("dialog"), h.AriaLabel(props.label)], props.children)
