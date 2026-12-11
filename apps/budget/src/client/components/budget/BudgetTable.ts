import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import { selectLook } from "@sth-life/framework/client/components/controls/Select.ts"
import { sx } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Checkbox } from "../controls/Checkbox.ts"
import type { Checked } from "../controls/Checkbox.ts"
import { InlineInput } from "../controls/InlineInput.ts"
import { NameForm } from "../controls/NameForm.ts"
import { Popover } from "../controls/Popover.ts"
import { SmallButton } from "../controls/SmallButton.ts"
import { Icon } from "../icons/Icon.ts"
import { AvailableBadge } from "./AvailableBadge.ts"
import type { BadgeState } from "./AvailableBadge.ts"
import { ProgressBar } from "./ProgressBar.ts"
import type { Progress } from "./ProgressBar.ts"

const rowHeight = "46px"

const styles = stylex.create({
  table: {
    width: "100%",
    borderCollapse: "collapse",
    tableLayout: "fixed",
    fontFamily: shape.fontBody,
    fontSize: "14px",
    color: colors.ink,
    fontVariantNumeric: "tabular-nums"
  },
  head: {
    position: "sticky",
    top: 0,
    zIndex: 2,
    backgroundColor: colors.empty,
    boxShadow: `inset 0 -1px 0 ${colors.line}`
  },
  headCell: {
    height: "38px",
    paddingInline: "10px",
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint,
    textAlign: "right",
    whiteSpace: "nowrap"
  },
  headName: { textAlign: "left", paddingLeft: "4px" },
  controlsCol: { width: "64px" },
  moneyCol: { width: "132px" },
  availableCol: { width: "144px" },
  compactControlsCol: { width: "36px" },
  compactMoneyCol: { width: "92px" },
  compactAvailableCol: { width: "108px" },
  controls: { display: "flex", alignItems: "center", gap: "6px", paddingLeft: "10px" },
  chevron: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    padding: 0,
    borderWidth: 0,
    borderRadius: "6px",
    backgroundColor: "transparent",
    color: colors.inkSoft,
    cursor: "pointer",
    ":hover": { backgroundColor: colors.railHover }
  },
  spacer: { display: "inline-block", width: "20px" },
  moveField: { display: "flex", flexDirection: "column", gap: "4px", paddingTop: "8px" },
  moveLabel: {
    fontSize: "11px",
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkFaint
  },
  moveSelect: {
    width: "100%",
    height: "32px",
    paddingInline: "8px",
    boxSizing: "border-box",
    borderRadius: "8px",
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: colors.line,
    backgroundColor: colors.raised,
    color: colors.ink,
    fontFamily: shape.fontBody,
    fontSize: "13px"
  },
  moveActions: { display: "flex", justifyContent: "flex-end", gap: "6px", paddingTop: "10px" },
  popoverActions: { display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "8px" },
  popoverButtons: { display: "flex", gap: "6px" },
  hide: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    height: "28px",
    paddingInline: "10px",
    borderRadius: shape.radiusControl,
    borderWidth: 0,
    backgroundColor: { default: colors.empty, ":hover": colors.railHover },
    color: colors.inkSoft,
    fontFamily: shape.fontBody,
    fontSize: "13px",
    fontWeight: 650,
    cursor: "pointer"
  },
  groupRow: {
    height: rowHeight,
    backgroundColor: colors.bg,
    cursor: "pointer",
    boxShadow: `inset 0 -1px 0 ${colors.line}`
  },
  groupCell: { textAlign: "left", fontWeight: "inherit" },
  groupName: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    paddingLeft: "4px",
    fontWeight: 750,
    fontSize: "13px",
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: colors.inkSoft
  },
  groupTotal: { paddingInline: "10px", textAlign: "right", color: colors.inkSoft, fontWeight: 650 },
  availableTotal: { paddingRight: "26px" },
  addButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "22px",
    height: "22px",
    padding: 0,
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: "transparent",
    color: colors.inkSoft,
    cursor: "pointer",
    opacity: { default: 0, ":focus-visible": 1 },
    ":hover": { backgroundColor: colors.railHover }
  },
  shown: { opacity: 1 },
  row: {
    height: rowHeight,
    backgroundColor: {
      default: colors.surface,
      ":hover": `color-mix(in srgb, ${colors.accent} 5%, ${colors.surface})`
    },
    boxShadow: `inset 0 -1px 0 ${colors.line}`,
    cursor: "default"
  },
  selected: {
    backgroundColor: {
      default: `color-mix(in srgb, ${colors.accent} 13%, ${colors.surface})`,
      ":hover": `color-mix(in srgb, ${colors.accent} 16%, ${colors.surface})`
    }
  },
  nameCell: { paddingLeft: "4px", paddingRight: "12px", overflow: "hidden" },
  nameCellOpen: { overflow: "visible", position: "relative", zIndex: 21 },
  nameStack: { display: "flex", flexDirection: "column", gap: "5px", justifyContent: "center" },
  nameLine: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", minWidth: 0 },
  nameStart: { display: "flex", alignItems: "center", gap: "6px", flex: "0 1 auto", minWidth: 0, maxWidth: "65%" },
  name: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.ink,
    font: "inherit",
    fontWeight: 600,
    cursor: "text",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    textAlign: "left",
    minWidth: 0,
    maxWidth: "100%"
  },
  nameAlone: { maxWidth: "100%" },
  target: { display: "inline-flex", flexShrink: 0, color: colors.accent },
  status: {
    flex: "1 1 0",
    minWidth: 0,
    textAlign: "right",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "12px",
    color: colors.inkFaint
  },
  warning: { color: colors.sand },
  danger: { color: colors.clay },
  moneyCell: { paddingInline: "10px", textAlign: "right", overflow: "visible" },
  amount: {
    width: "100%",
    height: "30px",
    paddingInline: "8px",
    borderWidth: 0,
    borderRadius: "8px",
    backgroundColor: "transparent",
    color: colors.ink,
    font: "inherit",
    fontVariantNumeric: "tabular-nums",
    textAlign: "right",
    cursor: "text",
    ":hover": { boxShadow: `inset 0 0 0 1px ${colors.line}` }
  },
  muted: { color: colors.inkFaint },
  linkAmount: { cursor: "pointer" },
  availableCell: { paddingRight: "16px", textAlign: "right" },
  badgeButton: { padding: 0, borderWidth: 0, backgroundColor: "transparent", cursor: "pointer", font: "inherit" },
  popoverTitle: { margin: 0, marginBottom: "8px", fontSize: "14px", fontWeight: 700 },
  popoverLine: { display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "12px", paddingBlock: "2px" },
  popoverText: { margin: 0, fontSize: "12px", color: colors.inkSoft },
  popoverNote: { margin: 0, marginTop: "8px", fontSize: "12px", color: colors.inkFaint, fontStyle: "italic" },
  payee: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  inflow: { color: colors.sage, fontWeight: 650 },
  outflow: { color: colors.clay, fontWeight: 650 },
  fieldError: { margin: 0, marginTop: "6px", fontSize: "12px", color: colors.clay },
  dragged: { opacity: 0.4 },
  dropBefore: { boxShadow: `inset 0 2px 0 ${colors.accent}, inset 0 -1px 0 ${colors.line}` },
  emptyCell: { padding: "40px", textAlign: "center", color: colors.inkSoft }
})

export type Tone = "quiet" | "warning" | "danger"

export type Amount = { readonly text: string; readonly muted: boolean }

export type ActivityLine = { readonly payee: string; readonly amount: string; readonly inflow: boolean }

export type Opened =
  | { readonly _tag: "Closed" }
  | { readonly _tag: "Renaming"; readonly text: string; readonly errors: ReadonlyArray<string> }
  | { readonly _tag: "Assigning"; readonly text: string; readonly placeholder: string }
  | { readonly _tag: "Activity"; readonly lines: ReadonlyArray<ActivityLine>; readonly total: string }
  | {
      readonly _tag: "Moving"
      readonly title: string
      readonly text: string
      readonly amount: string
      readonly direction: "From" | "To"
      readonly other: string
      readonly choices: ReadonlyArray<MoveChoiceGroup>
    }

export type MoveChoiceGroup = {
  readonly group: string
  readonly items: ReadonlyArray<{ readonly value: string; readonly label: string; readonly note?: string }>
}

export type CategoryLine = {
  readonly id: string
  readonly name: string
  readonly target: string | null
  readonly status: { readonly text: string; readonly tone: Tone }
  readonly progress: Progress
  readonly assigned: Amount
  readonly activity: Amount
  readonly available: { readonly state: BadgeState; readonly amount: string }
  readonly selected: boolean
  readonly opened: Opened
  readonly dragging: boolean
  readonly dropBefore: boolean
}

export type GroupLine = {
  readonly id: string
  readonly name: string
  readonly collapsed: boolean
  readonly checked: Checked
  readonly assigned: string
  readonly activity: string
  readonly available: string
  readonly adding: Option.Option<{
    readonly text: string
    readonly errors: ReadonlyArray<string>
    readonly saving: boolean
  }>
  readonly categories: ReadonlyArray<CategoryLine>
  readonly dragging: boolean
  readonly dropBefore: boolean
}

export type TableMessages<M> = {
  readonly hide: (id: string) => M
  readonly chooseOther: (key: string) => M
  readonly toggleAll: M
  readonly checkAll: M
  readonly toggleGroup: (id: string) => M
  readonly checkGroup: (id: string) => M
  readonly addCategory: (id: string) => M
  readonly clickRow: (id: string) => M
  readonly checkRow: (id: string) => M
  readonly rename: (id: string) => M
  readonly assign: (id: string) => M
  readonly showActivity: (id: string) => M
  readonly moveMoney: (id: string) => M
  readonly typed: (text: string) => M
  readonly save: M
  readonly cancel: M
  readonly stay: M
  readonly holdShift: (held: boolean) => M
  readonly dragGroup: (id: string) => M
  readonly dragCategory: (id: string) => M
  readonly overGroup: (id: string) => M
  readonly overCategory: (id: string, groupId: string) => M
  readonly drop: M
  readonly endDrag: M
  readonly focus: MountAction<M>
  readonly place: MountAction<M>
}

export type BudgetTableProps<M> = {
  readonly allCollapsed: boolean
  readonly checked: Checked
  readonly groups: ReadonlyArray<GroupLine>
  readonly empty: string
  readonly compact: boolean
  readonly messages: TableMessages<M>
}

const unlessCompact = <A>(compact: boolean, items: ReadonlyArray<A>): ReadonlyArray<A> => (compact ? [] : items)

const chevron = <M>(h: HtmlBuilder<M>, collapsed: boolean, label: string, onPress: M): Html =>
  h.button(
    [
      ...sx(h, styles.chevron),
      h.Type("button"),
      h.AriaLabel(label),
      h.AriaExpanded(!collapsed),
      h.OnClick(onPress, { propagation: "Stop" })
    ],
    [Icon(h, { name: collapsed ? "chevronRight" : "chevronDown", size: 16 })]
  )

const header = <M>(h: HtmlBuilder<M>, props: BudgetTableProps<M>): Html =>
  h.thead(sx(h, styles.head), [
    h.tr(
      [],
      [
        h.th(
          [...sx(h, styles.headCell), h.Scope("col")],
          [
            h.div(sx(h, styles.controls), [
              chevron(
                h,
                props.allCollapsed,
                props.allCollapsed ? "Expand all groups" : "Collapse all groups",
                props.messages.toggleAll
              ),
              ...unlessCompact(props.compact, [
                Checkbox(h, {
                  label: "Select all categories",
                  checked: props.checked,
                  onToggle: props.messages.checkAll
                })
              ])
            ])
          ]
        ),
        h.th([...sx(h, styles.headCell, styles.headName), h.Scope("col")], ["Category"]),
        h.th([...sx(h, styles.headCell), h.Scope("col")], ["Assigned"]),
        ...unlessCompact(props.compact, [h.th([...sx(h, styles.headCell), h.Scope("col")], ["Activity"])]),
        h.th([...sx(h, styles.headCell, styles.availableTotal), h.Scope("col")], ["Available"])
      ]
    )
  ])

const fieldErrors = <M>(h: HtmlBuilder<M>, errors: ReadonlyArray<string>): ReadonlyArray<Html> =>
  errors.map((text) => h.p([...sx(h, styles.fieldError), h.Role("alert")], [text]))

const newCategory = <M>(h: HtmlBuilder<M>, group: GroupLine, messages: TableMessages<M>): Html =>
  Popover(h, {
    label: `New category in ${group.name}`,
    open: Option.isSome(group.adding),
    onClose: messages.cancel,
    stay: messages.stay,
    place: messages.place,
    target: h.button(
      [
        ...sx(h, styles.addButton, Option.isSome(group.adding) && styles.shown),
        h.Type("button"),
        h.AriaLabel(`Add category to ${group.name}`),
        h.OnClick(messages.addCategory(group.id), { propagation: "Stop" })
      ],
      [Icon(h, { name: "plus", size: 14 })]
    ),
    children: Option.match(group.adding, {
      onNone: () => [],
      onSome: (adding) => [
        NameForm(h, {
          label: "New category name",
          placeholder: "New category",
          text: adding.text,
          errors: adding.errors,
          saving: adding.saving,
          onInput: messages.typed,
          onSave: messages.save,
          onCancel: messages.cancel,
          focus: messages.focus
        })
      ]
    })
  })

const groupRow = <M>(h: HtmlBuilder<M>, group: GroupLine, messages: TableMessages<M>, compact: boolean): Html =>
  h.tr(
    [
      ...sx(h, styles.groupRow, group.dragging && styles.dragged, group.dropBefore && styles.dropBefore),
      h.DataAttribute("group", group.id),
      h.Draggable(true),
      h.OnDragStart(messages.dragGroup(group.id)),
      h.OnDragOver(messages.overGroup(group.id)),
      h.OnDrop(messages.drop),
      h.OnDragEnd(messages.endDrag),
      h.OnClick(messages.toggleGroup(group.id))
    ],
    [
      h.td(
        [],
        [
          h.div(sx(h, styles.controls), [
            chevron(
              h,
              group.collapsed,
              group.collapsed ? `Expand ${group.name}` : `Collapse ${group.name}`,
              messages.toggleGroup(group.id)
            ),
            ...unlessCompact(compact, [
              Checkbox(h, {
                label: `Select ${group.name}`,
                checked: group.checked,
                onToggle: messages.checkGroup(group.id)
              })
            ])
          ])
        ]
      ),
      h.th(
        [...sx(h, styles.groupCell), h.Scope("rowgroup")],
        [h.div(sx(h, styles.groupName), [h.span([], [group.name]), newCategory(h, group, messages)])]
      ),
      h.td(sx(h, styles.groupTotal), [group.assigned]),
      ...unlessCompact(compact, [h.td(sx(h, styles.groupTotal), [group.activity])]),
      h.td(sx(h, styles.groupTotal, styles.availableTotal), [group.available])
    ]
  )

const nameButton = <M>(h: HtmlBuilder<M>, line: CategoryLine, messages: TableMessages<M>): Html =>
  h.button(
    [
      ...sx(h, styles.name),
      h.Type("button"),
      h.AriaLabel(`Rename ${line.name}`),
      h.OnClick(messages.rename(line.id), { propagation: "Stop" })
    ],
    [line.name]
  )

const renaming = <M>(h: HtmlBuilder<M>, line: CategoryLine, messages: TableMessages<M>): Html =>
  Popover(h, {
    label: `Rename ${line.name}`,
    open: line.opened._tag === "Renaming",
    onClose: messages.cancel,
    stay: messages.stay,
    place: messages.place,
    width: 220,
    target: nameButton(h, line, messages),
    children:
      line.opened._tag === "Renaming"
        ? [
            InlineInput(h, {
              label: "Category name",
              value: line.opened.text,
              placeholder: line.name,
              invalid: line.opened.errors.length > 0,
              blurSaves: false,
              onInput: messages.typed,
              onSave: messages.save,
              onCancel: messages.cancel,
              focus: messages.focus
            }),
            ...fieldErrors(h, line.opened.errors),
            h.div(sx(h, styles.popoverActions), [
              h.button(
                [
                  ...sx(h, styles.hide),
                  h.Type("button"),
                  h.AriaLabel(`Hide ${line.name}`),
                  h.OnClick(messages.hide(line.id), { propagation: "Stop" })
                ],
                [Icon(h, { name: "eyeOff", size: 14 }), "Hide"]
              ),
              h.div(sx(h, styles.popoverButtons), [
                SmallButton(h, { label: "Cancel", tone: "quiet", onPress: messages.cancel }),
                SmallButton(h, { label: "OK", tone: "primary", onPress: messages.save })
              ])
            ])
          ]
        : []
  })

type MovingView = Extract<Opened, { readonly _tag: "Moving" }>

const choiceOptions = <M>(h: HtmlBuilder<M>, view: MovingView): ReadonlyArray<Html> =>
  view.choices.flatMap((choice) => {
    const options = choice.items.map((item) =>
      h.option(
        [h.Value(item.value), h.Selected(item.value === view.other)],
        [item.note === undefined ? item.label : `${item.label}  ${item.note}`]
      )
    )

    return choice.group === "" ? options : [h.optgroup([h.LabelAttr(choice.group)], options)]
  })

const moving = <M>(h: HtmlBuilder<M>, view: MovingView, messages: TableMessages<M>): ReadonlyArray<Html> => [
  h.label(sx(h, styles.moveField), [
    h.span(sx(h, styles.moveLabel), ["Amount"]),
    InlineInput(h, {
      label: "Amount to move",
      value: view.amount,
      placeholder: "0.00",
      money: true,
      blurSaves: false,
      onInput: messages.typed,
      onSave: messages.save,
      onCancel: messages.cancel,
      focus: messages.focus
    })
  ]),
  h.label(sx(h, styles.moveField), [
    h.span(sx(h, styles.moveLabel), [view.direction]),
    h.select(
      [...sx(h, styles.moveSelect, selectLook.chevron), h.AriaLabel(view.direction), h.OnChange(messages.chooseOther)],
      choiceOptions(h, view)
    )
  ]),
  h.div(sx(h, styles.moveActions), [
    SmallButton(h, { label: "Cancel", tone: "quiet", onPress: messages.cancel }),
    SmallButton(h, { label: "Move", tone: "primary", onPress: messages.save })
  ])
]

const statusTone = (tone: Tone) => {
  if (tone === "danger") return styles.danger

  return tone === "warning" ? styles.warning : null
}

const showsStatus = (line: CategoryLine, compact: boolean): boolean => {
  if (compact) return false

  if (line.opened._tag === "Renaming") return false

  return line.status.text !== ""
}

const nameCell = <M>(h: HtmlBuilder<M>, line: CategoryLine, messages: TableMessages<M>, compact: boolean): Html => {
  const quiet = line.opened._tag === "Renaming"

  return h.td(sx(h, styles.nameCell, line.opened._tag === "Renaming" && styles.nameCellOpen), [
    h.div(sx(h, styles.nameStack), [
      h.div(sx(h, styles.nameLine), [
        h.div(sx(h, styles.nameStart, compact && styles.nameAlone), [
          renaming(h, line, messages),
          ...(quiet || line.target === null
            ? []
            : [
                h.span(
                  [...sx(h, styles.target), h.Title(line.target), h.AriaLabel(line.target), h.Role("img")],
                  [Icon(h, { name: "targetArrow", size: 14 })]
                )
              ])
        ]),
        ...(showsStatus(line, compact)
          ? [h.span(sx(h, styles.status, statusTone(line.status.tone)), [line.status.text])]
          : [])
      ]),
      ProgressBar(h, line.progress)
    ])
  ])
}

const assignedCell = <M>(h: HtmlBuilder<M>, line: CategoryLine, messages: TableMessages<M>, compact: boolean): Html =>
  h.td(
    sx(h, styles.moneyCell),
    line.opened._tag === "Assigning" && !compact
      ? [
          InlineInput(h, {
            label: `Assigned to ${line.name}`,
            value: line.opened.text,
            placeholder: line.opened.placeholder,
            money: true,
            onInput: messages.typed,
            onSave: messages.save,
            onCancel: messages.cancel,
            focus: messages.focus
          })
        ]
      : [
          h.button(
            [
              ...sx(h, styles.amount, line.assigned.muted && styles.muted),
              h.Type("button"),
              h.AriaLabel(`Assigned to ${line.name}: ${line.assigned.text}`),
              h.DataAttribute("pane-item", ""),
              h.OnClick(messages.assign(line.id), { propagation: "Stop" })
            ],
            [line.assigned.text]
          )
        ]
  )

const activityLines = <M>(
  h: HtmlBuilder<M>,
  opened: Extract<Opened, { readonly _tag: "Activity" }>
): ReadonlyArray<Html> =>
  opened.lines.length === 0
    ? [h.p(sx(h, styles.popoverText), [`${opened.total} in transactions this month`])]
    : opened.lines.map((entry) =>
        h.div(sx(h, styles.popoverLine), [
          h.span(sx(h, styles.payee), [entry.payee]),
          h.span(sx(h, entry.inflow ? styles.inflow : styles.outflow), [entry.amount])
        ])
      )

const activityCell = <M>(h: HtmlBuilder<M>, line: CategoryLine, messages: TableMessages<M>): Html =>
  h.td(sx(h, styles.moneyCell), [
    Popover(h, {
      label: `Activity in ${line.name}`,
      open: line.opened._tag === "Activity",
      align: "center",
      width: 280,
      onClose: messages.cancel,
      stay: messages.stay,
      place: messages.place,
      target: h.button(
        [
          ...sx(h, styles.amount, styles.linkAmount, line.activity.muted && styles.muted),
          h.Type("button"),
          h.AriaLabel(`Activity in ${line.name}: ${line.activity.text}`),
          h.OnClick(messages.showActivity(line.id), { propagation: "Stop" })
        ],
        [line.activity.text]
      ),
      children:
        line.opened._tag === "Activity"
          ? [h.h3(sx(h, styles.popoverTitle), ["Activity Details"]), ...activityLines(h, line.opened)]
          : []
    })
  ])

const availableCell = <M>(h: HtmlBuilder<M>, line: CategoryLine, messages: TableMessages<M>): Html =>
  h.td(sx(h, styles.availableCell), [
    Popover(h, {
      label: `Move money for ${line.name}`,
      open: line.opened._tag === "Moving",
      align: "end",
      width: 260,
      onClose: messages.cancel,
      stay: messages.stay,
      place: messages.place,
      target: h.button(
        [
          ...sx(h, styles.badgeButton),
          h.Type("button"),
          h.AriaLabel(`Available in ${line.name}: ${line.available.amount}`),
          h.OnClick(messages.moveMoney(line.id), { propagation: "Stop" })
        ],
        [AvailableBadge(h, line.available)]
      ),
      children:
        line.opened._tag === "Moving"
          ? [
              h.h3(sx(h, styles.popoverTitle), [line.opened.title]),
              h.p(sx(h, styles.popoverText), [line.opened.text]),
              ...moving(h, line.opened, messages)
            ]
          : []
    })
  ])

const categoryRow = <M>(
  h: HtmlBuilder<M>,
  groupId: string,
  line: CategoryLine,
  messages: TableMessages<M>,
  compact: boolean
): Html =>
  h.tr(
    [
      ...sx(
        h,
        styles.row,
        line.selected && styles.selected,
        line.dragging && styles.dragged,
        line.dropBefore && styles.dropBefore
      ),
      h.DataAttribute("category", line.id),
      h.AriaSelected(line.selected),
      h.Tabindex(-1),
      h.Draggable(true),
      h.OnDragStart(messages.dragCategory(line.id)),
      h.OnDragOver(messages.overCategory(line.id, groupId)),
      h.OnDrop(messages.drop),
      h.OnDragEnd(messages.endDrag),
      h.OnClick(messages.clickRow(line.id))
    ],
    [
      h.td(
        [],
        [
          h.div(sx(h, styles.controls), [
            h.span(sx(h, styles.spacer), []),
            ...unlessCompact(compact, [
              Checkbox(h, {
                label: `Select ${line.name}`,
                checked: line.selected ? "all" : "none",
                onToggle: messages.checkRow(line.id)
              })
            ])
          ])
        ]
      ),
      nameCell(h, line, messages, compact),
      assignedCell(h, line, messages, compact),
      ...unlessCompact(compact, [activityCell(h, line, messages)]),
      availableCell(h, line, messages)
    ]
  )

const groupBody = <M>(h: HtmlBuilder<M>, group: GroupLine, messages: TableMessages<M>, compact: boolean): Html =>
  h.tbody(
    [h.AriaLabel(group.name)],
    [
      groupRow(h, group, messages, compact),
      ...(group.collapsed ? [] : group.categories.map((line) => categoryRow(h, group.id, line, messages, compact)))
    ]
  )

const columns = <M>(h: HtmlBuilder<M>, compact: boolean): ReadonlyArray<Html> =>
  compact
    ? [
        h.col(sx(h, styles.compactControlsCol)),
        h.col([]),
        h.col(sx(h, styles.compactMoneyCol)),
        h.col(sx(h, styles.compactAvailableCol))
      ]
    : [
        h.col(sx(h, styles.controlsCol)),
        h.col([]),
        h.col(sx(h, styles.moneyCol)),
        h.col(sx(h, styles.moneyCol)),
        h.col(sx(h, styles.availableCol))
      ]

const shiftKey =
  <M>(messages: TableMessages<M>, held: boolean) =>
  (key: string) =>
    key === "Shift" ? Option.some(messages.holdShift(held)) : Option.none()

export const BudgetTable = <M>(h: HtmlBuilder<M>, props: BudgetTableProps<M>): Html =>
  h.table(
    [
      ...sx(h, styles.table),
      h.AriaLabel("Budget"),
      h.DataAttribute("pane", "main"),
      h.OnKeyDownPreventDefault(shiftKey(props.messages, true)),
      h.OnKeyUpPreventDefault(shiftKey(props.messages, false))
    ],
    [
      h.colgroup([], columns(h, props.compact)),
      header(h, props),
      ...(props.groups.length === 0
        ? [
            h.tbody(
              [],
              [h.tr([], [h.td([...sx(h, styles.emptyCell), h.Colspan(props.compact ? 4 : 5)], [props.empty])])]
            )
          ]
        : props.groups.map((group) => groupBody(h, group, props.messages, props.compact)))
    ]
  )
