import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  page: {
    minHeight: "100dvh",
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "14px",
    paddingInline: "24px",
    backgroundColor: colors.bg,
    color: colors.inkSoft,
    fontFamily: shape.fontBody,
    fontSize: "15px",
    textAlign: "center"
  },
  title: { margin: 0, color: colors.ink, fontSize: "18px", fontWeight: 700 },
  hint: { margin: 0, maxWidth: "280px", lineHeight: 1.45 },
  message: { display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" },
  reload: {
    paddingBlock: "10px",
    paddingInline: "20px",
    borderRadius: "999px",
    backgroundColor: colors.accent,
    color: colors.accentInk,
    fontWeight: 700,
    textDecoration: "none"
  }
})

export type CrashScreenProps = { readonly reloading: boolean }

export const CrashScreen = <M>(h: HtmlBuilder<M>, props: CrashScreenProps): Html =>
  h.main(sx(h, styles.page), [
    h.div(
      [...sx(h, styles.message), h.Role("alert")],
      props.reloading
        ? [h.p(sx(h, styles.title), ["Reloading…"])]
        : [
            h.p(sx(h, styles.title), ["Something went wrong"]),
            h.p(sx(h, styles.hint), ["It has been reported. Reloading usually fixes it."]),
            h.a([...sx(h, styles.reload), h.Href(".")], ["Reload"])
          ]
    )
  ])
