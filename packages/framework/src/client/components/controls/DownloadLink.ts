import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  link: {
    display: "inline-block",
    borderRadius: shape.radiusControl,
    backgroundColor: colors.accent,
    color: colors.accentInk,
    fontSize: "14px",
    fontWeight: 700,
    paddingBlock: "9px",
    paddingInline: "16px",
    textDecoration: "none",
    whiteSpace: "nowrap"
  }
})

export type DownloadLinkProps = { readonly label: string; readonly href: string; readonly fileName: string }

export const DownloadLink = <M>(h: HtmlBuilder<M>, props: DownloadLinkProps): Html =>
  h.a([...sx(h, styles.link), h.Href(props.href), h.Download(props.fileName)], [props.label])
