import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors } from "@sth-life/framework/client/theme/tokens.stylex.ts"

export type Tone = "wish" | "celebrate" | "ends" | "money" | "warning"

const styles = stylex.create({
  list: { listStyle: "none", margin: 0, padding: 0, position: "relative" },
  item: {
    display: "grid",
    gridTemplateColumns: "88px 22px minmax(0, 1fr)",
    alignItems: "start",
    columnGap: "10px",
    paddingBlock: "8px"
  },
  date: { fontSize: "13px", fontWeight: 650, color: colors.inkSoft, textAlign: "right", paddingTop: "2px" },
  rail: { position: "relative", display: "flex", justifyContent: "center", alignSelf: "stretch" },
  line: { position: "absolute", top: "-8px", bottom: "-8px", width: "2px", backgroundColor: colors.line },
  lineFromDot: { top: "10px" },
  lineToDot: { bottom: "auto", height: "18px" },
  lineAlone: { display: "none" },
  dot: {
    position: "relative",
    marginTop: "4px",
    width: "12px",
    height: "12px",
    borderRadius: "999px",
    boxShadow: `0 0 0 3px ${colors.bg}`
  },
  wish: { backgroundColor: colors.accent },
  celebrate: { backgroundColor: colors.sand, width: "16px", height: "16px", marginTop: "2px" },
  ends: { backgroundColor: colors.sky },
  money: { backgroundColor: colors.sage },
  warning: { backgroundColor: colors.clay },
  title: { fontSize: "16px", fontWeight: 650 },
  detail: { fontSize: "14px", color: colors.inkSoft, marginTop: "1px" }
})

const toneStyle = {
  wish: styles.wish,
  celebrate: styles.celebrate,
  ends: styles.ends,
  money: styles.money,
  warning: styles.warning
}

export type TimelineProps = { readonly label: string; readonly children: ReadonlyArray<Html> }

export const Timeline = <M>(h: HtmlBuilder<M>, props: TimelineProps): Html =>
  h.ol([...sx(h, styles.list), h.AriaLabel(props.label)], props.children)

export type TimelineItemProps = {
  readonly day: string
  readonly first: boolean
  readonly last: boolean
  readonly date: string
  readonly tone: Tone
  readonly title: string
  readonly detail: string
}

export const TimelineItem = <M>(h: HtmlBuilder<M>, props: TimelineItemProps): Html =>
  h.li(
    [...sx(h, styles.item), h.DataAttribute("day", props.day)],
    [
      h.span(sx(h, styles.date), [props.date]),
      h.span(
        [...sx(h, styles.rail), h.AriaHidden(true)],
        [
          h.span(
            sx(
              h,
              styles.line,
              props.first && styles.lineFromDot,
              props.last && styles.lineToDot,
              props.first && props.last && styles.lineAlone
            ),
            []
          ),
          h.span(sx(h, styles.dot, toneStyle[props.tone]), [])
        ]
      ),
      h.div(
        [],
        [
          h.div(sx(h, styles.title), [props.tone === "celebrate" ? `🎉 ${props.title}` : props.title]),
          h.div(sx(h, styles.detail), [props.detail])
        ]
      )
    ]
  )
