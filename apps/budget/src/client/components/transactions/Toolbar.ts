import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    paddingBlock: "8px",
    paddingInline: "16px",
    borderBottom: `1px solid ${colors.line}`,
    backgroundColor: colors.surface
  },
  start: { display: "flex", alignItems: "center", gap: "6px" },
  search: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    flex: "0 1 220px",
    minWidth: "120px",
    height: "32px",
    paddingInline: "10px",
    boxSizing: "border-box",
    borderRadius: shape.radiusControl,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.inkFaint
  },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    outline: "none",
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    "::placeholder": { color: colors.inkFaint }
  }
})

export type ToolbarProps<M> = {
  readonly accountName: string
  readonly search: string
  readonly onSearch: (text: string) => M
  readonly onAdd: Option.Option<M>
  readonly history: {
    readonly canUndo: boolean
    readonly canRedo: boolean
    readonly undo: M
    readonly redo: M
  }
}

export const Toolbar = <M>(h: HtmlBuilder<M>, props: ToolbarProps<M>): Html =>
  h.div(sx(h, styles.bar), [
    h.div(sx(h, styles.start), [
      ...Option.match(props.onAdd, {
        onNone: () => [],
        onSome: (onPress) => [SmallButton(h, { label: "Add Transaction", icon: "plus", tone: "link", onPress })]
      }),
      SmallButton(h, {
        label: "Undo",
        title: "Undo (Cmd+Z)",
        icon: "arrowBackUp",
        iconOnly: true,
        tone: "quiet",
        disabled: !props.history.canUndo,
        onPress: props.history.undo
      }),
      SmallButton(h, {
        label: "Redo",
        title: "Redo (Cmd+Shift+Z)",
        icon: "arrowForwardUp",
        iconOnly: true,
        tone: "quiet",
        disabled: !props.history.canRedo,
        onPress: props.history.redo
      })
    ]),
    h.label(sx(h, styles.search), [
      Icon(h, { name: "search", size: 14 }),
      h.input([
        ...sx(h, styles.input),
        h.Type("search"),
        h.AriaLabel(`Search ${props.accountName}`),
        h.Placeholder(`Search ${props.accountName}...`),
        h.Value(props.search),
        h.OnInput(props.onSearch)
      ])
    ])
  ])
