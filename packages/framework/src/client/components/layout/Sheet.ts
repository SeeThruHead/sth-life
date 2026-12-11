import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  cover: {
    position: "absolute",
    inset: 0,
    backgroundColor: colors.bg,
    paddingBlock: "20px 32px",
    paddingInline: "18px",
    overflowY: "auto",
    zIndex: 2
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: shape.radiusCard,
    boxShadow: colors.shadow,
    padding: "22px"
  },
  side: { position: "sticky", top: "24px" },
  inline: { marginBlockEnd: "20px" }
})

export type SheetProps = {
  readonly label: string
  readonly placement?: "cover" | "side" | "inline"
  readonly children: ReadonlyArray<Html>
}

const placed = (placement: SheetProps["placement"]) => {
  if (placement === "cover") return [styles.cover]

  if (placement === "side") return [styles.panel, styles.side]

  return [styles.panel, styles.inline]
}

export const Sheet = <M>(h: HtmlBuilder<M>, props: SheetProps): Html =>
  h.div([...sx(h, ...placed(props.placement)), h.Role("dialog"), h.AriaLabel(props.label)], props.children)
