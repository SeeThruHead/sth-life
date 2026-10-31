import * as stylex from "@stylexjs/stylex"
import type { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "../../theme/sx.ts"
import { colors, shape } from "../../theme/tokens.stylex.ts"

const styles = stylex.create({
  backdrop: {
    position: "fixed",
    inset: 0,
    zIndex: 70,
    backgroundColor: "rgba(30, 24, 18, 0.28)"
  },
  dialog: {
    position: "fixed",
    top: "max(12vh, 24px)",
    left: "50%",
    transform: "translateX(-50%)",
    zIndex: 71,
    display: "flex",
    flexDirection: "column",
    width: "min(600px, calc(100vw - 24px))",
    maxHeight: "min(520px, 70vh)",
    boxSizing: "border-box",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    boxShadow: colors.shadow,
    overflow: "hidden",
    fontFamily: shape.fontBody
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    paddingBlock: "16px",
    paddingInline: "18px",
    borderWidth: 0,
    borderBottom: `1px solid ${colors.line}`,
    outline: "none",
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "17px"
  },
  list: { flex: 1, minHeight: 0, overflowY: "auto", margin: 0, paddingBlock: "6px", paddingInline: "6px" },
  option: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    minHeight: "40px",
    paddingInline: "12px",
    boxSizing: "border-box",
    borderWidth: 0,
    borderRadius: "10px",
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "14px",
    textAlign: "left",
    cursor: "pointer"
  },
  current: { backgroundColor: `color-mix(in srgb, ${colors.accent} 16%, ${colors.raised})` },
  title: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  group: { color: colors.inkSoft, fontSize: "12px", whiteSpace: "nowrap" },
  keys: {
    paddingInline: "6px",
    paddingBlock: "2px",
    borderRadius: "6px",
    backgroundColor: colors.bg,
    color: colors.inkSoft,
    fontSize: "12px",
    fontWeight: 700,
    whiteSpace: "nowrap"
  },
  empty: { margin: 0, paddingBlock: "16px", paddingInline: "14px", color: colors.inkSoft, fontSize: "14px" }
})

export type PaletteItem = { readonly title: string; readonly group: string; readonly keys: string }

export type CommandPaletteProps<M> = {
  readonly query: string
  readonly items: ReadonlyArray<PaletteItem>
  readonly at: number
  readonly onType: (text: string) => M
  readonly onKey: (key: string, modifiers: { readonly ctrlKey: boolean }) => Option.Option<M>
  readonly onChoose: (index: number) => M
  readonly onClose: M
  readonly focus: MountAction<M>
}

const optionId = (index: number): string => `palette-option-${String(index)}`

const option = <M>(h: HtmlBuilder<M>, props: CommandPaletteProps<M>, item: PaletteItem, index: number): Html =>
  h.button(
    [
      ...sx(h, styles.option, index === props.at && styles.current),
      h.Type("button"),
      h.Id(optionId(index)),
      h.Role("option"),
      h.AriaSelected(index === props.at),
      h.Tabindex(-1),
      h.OnClick(props.onChoose(index))
    ],
    [
      h.span(sx(h, styles.title), [item.title]),
      h.span(sx(h, styles.group), [item.group]),
      ...(item.keys === "" ? [] : [h.span(sx(h, styles.keys), [item.keys])])
    ]
  )

export const CommandPalette = <M>(h: HtmlBuilder<M>, props: CommandPaletteProps<M>): Html =>
  h.div(
    [],
    [
      h.div([...sx(h, styles.backdrop), h.OnClick(props.onClose)], []),
      h.div(
        [...sx(h, styles.dialog), h.Role("dialog"), h.AriaLabel("Command palette")],
        [
          h.input([
            ...sx(h, styles.input),
            h.Type("text"),
            h.Role("combobox"),
            h.AriaLabel("Search commands and places"),
            h.AriaExpanded(true),
            h.AriaControls("palette-list"),
            h.AriaAutocomplete("list"),
            h.AriaActiveDescendant(optionId(props.at)),
            h.Autocomplete("off"),
            h.Placeholder("Go to, open or run…"),
            h.Value(props.query),
            h.OnInput(props.onType),
            h.OnKeyDownPreventDefault(props.onKey),
            h.OnMount(props.focus)
          ]),
          h.div(
            [...sx(h, styles.list), h.Id("palette-list"), h.Role("listbox"), h.AriaLabel("Matches")],
            props.items.length === 0
              ? [h.p(sx(h, styles.empty), ["Nothing matches."])]
              : props.items.map((item, index) => option(h, props, item, index))
          )
        ]
      )
    ]
  )
