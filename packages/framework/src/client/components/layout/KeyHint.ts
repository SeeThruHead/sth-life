import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  contents: { display: "contents" },
  hint: {
    position: "fixed",
    left: "50%",
    bottom: "calc(88px + env(safe-area-inset-bottom))",
    maxHeight: "calc(100% - 140px)",
    overflowY: "auto",
    transform: "translateX(-50%)",
    zIndex: 60,
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    minWidth: "260px",
    maxWidth: "min(520px, calc(100vw - 32px))",
    paddingBlock: "12px",
    paddingInline: "14px",
    boxSizing: "border-box",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.ink,
    color: colors.surface,
    boxShadow: colors.shadow,
    fontFamily: shape.fontBody
  },
  head: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px" },
  pressed: { fontSize: "14px", fontWeight: 750, letterSpacing: "0.02em" },
  cancel: { fontSize: "12px", opacity: 0.75 },
  list: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
    gap: "6px 16px",
    margin: 0,
    padding: 0,
    listStyle: "none"
  },
  item: { display: "flex", alignItems: "center", gap: "10px", fontSize: "13px" },
  key: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: "24px",
    height: "24px",
    paddingInline: "6px",
    boxSizing: "border-box",
    borderRadius: "6px",
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: "12px",
    fontWeight: 750
  }
})

export type KeyHintProps = {
  readonly pressed: string
  readonly hints: ReadonlyArray<{ readonly key: string; readonly title: string }>
}

export const KeyHint = <M>(h: HtmlBuilder<M>, props: KeyHintProps): Html =>
  h.div(
    [...sx(h, styles.hint), h.Role("status"), h.AriaLabel(`Keys pressed: ${props.pressed}`)],
    [
      h.div(sx(h, styles.head), [
        h.span(sx(h, styles.pressed), [props.pressed]),
        h.span(sx(h, styles.cancel), ["Esc cancels"])
      ]),
      h.ul(
        sx(h, styles.list),
        props.hints.map((hint) =>
          h.li(sx(h, styles.item), [h.span(sx(h, styles.key), [hint.key]), h.span([], [hint.title])])
        )
      )
    ]
  )

export const WithKeyHint = <M>(
  h: HtmlBuilder<M>,
  props: { readonly hint: KeyHintProps | null; readonly child: Html; readonly overlays?: ReadonlyArray<Html> }
): Html =>
  h.div(sx(h, styles.contents), [
    props.child,
    ...(props.hint === null ? [] : [KeyHint(h, props.hint)]),
    ...(props.overlays ?? [])
  ])
