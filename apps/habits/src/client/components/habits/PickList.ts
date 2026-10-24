import * as stylex from "@stylexjs/stylex"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"

const styles = stylex.create({
  list: {
    display: "flex",
    flexDirection: "column",
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: colors.line,
    borderRadius: shape.radiusCard,
    backgroundColor: colors.surface,
    overflow: "hidden"
  },
  row: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    textAlign: "left",
    paddingBlock: "11px",
    paddingInline: "14px",
    cursor: "pointer",
    ":focus-visible": { outline: `2px solid ${colors.accent}`, outlineOffset: "-2px" }
  },
  divided: { borderTopWidth: "1px", borderTopStyle: "solid", borderTopColor: colors.line },
  picked: { backgroundColor: "color-mix(in oklab, var(--cat) 12%, var(--surface))" },
  locked: { cursor: "default", color: colors.inkFaint },
  dot: { flexShrink: 0, width: "10px", height: "10px", borderRadius: "999px", backgroundColor: "var(--cat)" },
  text: { display: "flex", flexDirection: "column", gap: "2px", flexGrow: 1, minWidth: 0 },
  name: { fontSize: "15px", fontWeight: 600 },
  note: { fontSize: "13px", color: colors.inkSoft },
  lockedNote: { color: colors.inkFaint },
  box: {
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    width: "22px",
    height: "22px",
    borderRadius: "999px",
    borderWidth: "2px",
    borderStyle: "solid",
    borderColor: colors.line,
    color: colors.accentInk,
    fontSize: "13px",
    fontWeight: 800
  },
  boxOn: { borderColor: colors.accent, backgroundColor: colors.accent }
})

export type Pick<A> = {
  readonly value: A
  readonly label: string
  readonly note: string
  readonly color: string
  readonly picked: boolean
  readonly locked: boolean
}

export type PickListProps<M, A> = {
  readonly label: string
  readonly options: ReadonlyArray<Pick<A>>
  readonly onToggle: (value: A) => M
}

const pickRow = <M, A>(h: HtmlBuilder<M>, props: PickListProps<M, A>, option: Pick<A>, index: number): Html =>
  h.button(
    [
      ...sxv(
        h,
        { "--cat": option.color, "--surface": colors.surface },
        styles.row,
        index > 0 && styles.divided,
        option.picked && styles.picked,
        option.locked && styles.locked
      ),
      h.Type("button"),
      h.AriaPressed(option.picked ? "true" : "false"),
      ...(option.locked ? [h.Disabled(true)] : [h.OnClick(props.onToggle(option.value))])
    ],
    [
      h.span(sx(h, styles.dot), []),
      h.span(sx(h, styles.text), [
        h.span(sx(h, styles.name), [option.label]),
        h.span(sx(h, styles.note, option.locked && styles.lockedNote), [option.note])
      ]),
      h.span([...sx(h, styles.box, option.picked && styles.boxOn), h.AriaHidden(true)], [option.picked ? "✓" : ""])
    ]
  )

export const PickList = <M, A>(h: HtmlBuilder<M>, props: PickListProps<M, A>): Html =>
  h.div(
    [...sx(h, styles.list), h.Role("group"), h.AriaLabel(props.label)],
    props.options.map((option, index) => pickRow(h, props, option, index))
  )
