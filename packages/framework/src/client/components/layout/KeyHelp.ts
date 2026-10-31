import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  backdrop: { position: "fixed", inset: 0, zIndex: 70, backgroundColor: "rgba(30, 24, 18, 0.28)" },
  dialog: {
    position: "fixed",
    top: "max(8vh, 16px)",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 71,
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    width: "min(760px, calc(100vw - 24px))",
    maxHeight: "84vh",
    overflowY: "auto",
    paddingBlock: "18px",
    paddingInline: "20px",
    boxSizing: "border-box",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    boxShadow: colors.shadow,
    color: colors.ink,
    fontFamily: shape.fontBody
  },
  head: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" },
  title: { margin: 0, fontSize: "18px", fontWeight: 750 },
  close: {
    appearance: "none",
    paddingBlock: "6px",
    paddingInline: "12px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  groups: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "18px 28px" },
  group: { display: "flex", flexDirection: "column", gap: "6px" },
  groupName: {
    margin: 0,
    color: colors.inkSoft,
    fontSize: "11px",
    fontWeight: 750,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },
  row: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "12px", fontSize: "14px" },
  keys: { color: colors.inkSoft, fontSize: "13px", fontWeight: 700, whiteSpace: "nowrap" },
  hint: { margin: 0, color: colors.inkSoft, fontSize: "13px" }
})

export type KeyHelpGroup = {
  readonly group: string
  readonly rows: ReadonlyArray<{ readonly title: string; readonly keys: string }>
}

export type KeyHelpProps<M> = {
  readonly groups: ReadonlyArray<KeyHelpGroup>
  readonly onClose: M
  readonly focus: MountAction<M>
}

export const KeyHelp = <M>(h: HtmlBuilder<M>, props: KeyHelpProps<M>): Html =>
  h.div(
    [],
    [
      h.div([...sx(h, styles.backdrop), h.OnClick(props.onClose)], []),
      h.div(
        [
          ...sx(h, styles.dialog),
          h.Role("dialog"),
          h.AriaLabel("Keyboard shortcuts"),
          h.OnKeyDownPreventDefault((key) => (key === "Escape" ? Option.some(props.onClose) : Option.none()))
        ],
        [
          h.div(sx(h, styles.head), [
            h.h2(sx(h, styles.title), ["Keyboard shortcuts"]),
            h.button(
              [...sx(h, styles.close), h.Type("button"), h.OnClick(props.onClose), h.OnMount(props.focus)],
              ["Close"]
            )
          ]),
          h.p(sx(h, styles.hint), ["Change any of these in Settings, under Keyboard."]),
          h.div(
            sx(h, styles.groups),
            props.groups.map((group) =>
              h.section(
                [...sx(h, styles.group), h.AriaLabel(group.group)],
                [
                  h.h3(sx(h, styles.groupName), [group.group]),
                  ...group.rows.map((row) =>
                    h.div(sx(h, styles.row), [
                      h.span([], [row.title]),
                      h.span(sx(h, styles.keys), [row.keys === "" ? "Not set" : row.keys])
                    ])
                  )
                ]
              )
            )
          )
        ]
      )
    ]
  )
