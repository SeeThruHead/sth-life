import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { NameForm } from "../controls/NameForm.ts"
import { Popover } from "../controls/Popover.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"

const styles = stylex.create({
  quick: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    paddingBlock: "6px",
    paddingInline: "20px",
    overflowX: "auto",
    scrollbarWidth: "none"
  },
  chip: {
    display: "inline-flex",
    flexShrink: 0,
    whiteSpace: "nowrap",
    alignItems: "center",
    gap: "6px",
    height: "30px",
    paddingInline: "14px",
    borderRadius: shape.radiusControl,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: "transparent",
    backgroundColor: { default: colors.empty, ":hover": colors.railHover },
    color: colors.inkSoft,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.accent, color: colors.accentInk },
  danger: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.clay} 14%, transparent)`,
      ":hover": `color-mix(in srgb, ${colors.clay} 20%, transparent)`
    },
    color: colors.clay
  },
  dangerOn: { borderColor: colors.clay },
  cover: {
    backgroundColor: { default: colors.clay, ":hover": `color-mix(in srgb, ${colors.clay} 85%, black)` },
    color: colors.surface
  },
  bar: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    paddingBlock: "8px",
    paddingInline: "12px",
    borderBottom: `1px solid ${colors.line}`
  },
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
  searchInput: {
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    outline: "none",
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    "::placeholder": { color: colors.inkFaint }
  },
  grow: { flex: 1 },
  fixed: { display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }
})

export type QuickFilter = "all" | "overspent" | "underfunded" | "available"

export type QuickFiltersProps<M> = {
  readonly filter: QuickFilter
  readonly overspent: number
  readonly onChoose: (filter: QuickFilter) => M
  readonly onCover: M
}

const chip = <M>(h: HtmlBuilder<M>, props: QuickFiltersProps<M>, value: QuickFilter, label: string): Html =>
  h.button(
    [
      ...sx(h, styles.chip, props.filter === value && styles.chipOn),
      h.Type("button"),
      h.AriaPressed(String(props.filter === value)),
      h.OnClick(props.onChoose(value))
    ],
    [label]
  )

const overspentChip = <M>(h: HtmlBuilder<M>, props: QuickFiltersProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.chip, styles.danger, props.filter === "overspent" && styles.dangerOn),
      h.Type("button"),
      h.AriaPressed(String(props.filter === "overspent")),
      h.OnClick(props.onChoose("overspent"))
    ],
    [Icon(h, { name: "alertTriangle", size: 14 }), `${props.overspent} Overspent`]
  )

const coverChip = <M>(h: HtmlBuilder<M>, props: QuickFiltersProps<M>): Html =>
  h.button(
    [
      ...sx(h, styles.chip, styles.cover),
      h.Type("button"),
      h.AriaLabel("Cover all overspending"),
      h.OnClick(props.onCover)
    ],
    ["Cover"]
  )

export const QuickFilters = <M>(h: HtmlBuilder<M>, props: QuickFiltersProps<M>): Html =>
  h.div(
    [...sx(h, styles.quick), h.Role("group"), h.AriaLabel("Show categories")],
    [
      chip(h, props, "all", "All"),
      ...(props.overspent > 0 ? [overspentChip(h, props), coverChip(h, props)] : []),
      chip(h, props, "underfunded", "Underfunded"),
      chip(h, props, "available", "Money Available")
    ]
  )

export type History<M> = {
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly undo: M
  readonly redo: M
}

export type CategoryBarProps<M> = {
  readonly search: string
  readonly onSearch: (text: string) => M
  readonly adding: Option.Option<{
    readonly text: string
    readonly errors: ReadonlyArray<string>
    readonly saving: boolean
  }>
  readonly onAddGroup: M
  readonly typed: (text: string) => M
  readonly save: M
  readonly cancel: M
  readonly stay: M
  readonly focus: MountAction<M>
  readonly place: MountAction<M>
  readonly history: Option.Option<History<M>>
}

const historyButtons = <M>(h: HtmlBuilder<M>, history: History<M>): ReadonlyArray<Html> => [
  SmallButton(h, {
    label: "Undo",
    title: "Undo (Cmd+Z)",
    icon: "arrowBackUp",
    iconOnly: true,
    tone: "quiet",
    disabled: !history.canUndo,
    onPress: history.undo
  }),
  SmallButton(h, {
    label: "Redo",
    title: "Redo (Cmd+Shift+Z)",
    icon: "arrowForwardUp",
    iconOnly: true,
    tone: "quiet",
    disabled: !history.canRedo,
    onPress: history.redo
  })
]

export const CategoryBar = <M>(h: HtmlBuilder<M>, props: CategoryBarProps<M>): Html =>
  h.div(sx(h, styles.bar), [
    h.label(sx(h, styles.search), [
      Icon(h, { name: "search", size: 14 }),
      h.input([
        ...sx(h, styles.searchInput),
        h.Type("search"),
        h.AriaLabel("Filter categories"),
        h.Placeholder("Filter categories..."),
        h.Value(props.search),
        h.OnInput(props.onSearch)
      ])
    ]),
    h.div(sx(h, styles.fixed), [
      Popover(h, {
        label: "New category group",
        open: Option.isSome(props.adding),
        onClose: props.cancel,
        stay: props.stay,
        place: props.place,
        width: 260,
        target: SmallButton(h, { label: "Category Group", icon: "plus", tone: "link", onPress: props.onAddGroup }),
        children: Option.match(props.adding, {
          onNone: () => [],
          onSome: (adding) => [
            NameForm(h, {
              label: "New category group name",
              placeholder: "New category group",
              text: adding.text,
              errors: adding.errors,
              saving: adding.saving,
              onInput: props.typed,
              onSave: props.save,
              onCancel: props.cancel,
              focus: props.focus
            })
          ]
        })
      })
    ]),
    h.div(sx(h, styles.grow), []),
    ...Option.match(props.history, {
      onNone: () => [],
      onSome: (history) => [h.div(sx(h, styles.fixed), historyButtons(h, history))]
    })
  ])
