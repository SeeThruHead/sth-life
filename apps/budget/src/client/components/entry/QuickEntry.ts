import * as stylex from "@stylexjs/stylex"
import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import type { MountAction } from "foldkit/mount"
import type * as Form from "@sth-life/framework/Form.ts"
import { sx, sxv } from "@sth-life/framework/client/theme/sx.ts"
import { colors, shape } from "@sth-life/framework/client/theme/tokens.stylex.ts"
import { Toggle } from "@sth-life/framework/client/components/controls/Toggle.ts"
import { TextControl } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Icon } from "../icons/Icon.ts"
import { CategoryPicker } from "../transactions/CategoryPicker.ts"
import type { CategoryPickerProps } from "../transactions/CategoryPicker.ts"

const styles = stylex.create({
  screen: {
    position: "fixed",
    inset: 0,
    zIndex: 40,
    display: "flex",
    flexDirection: "column",
    backgroundColor: colors.bg,
    color: colors.ink,
    fontFamily: shape.fontBody,
    paddingTop: "env(safe-area-inset-top)",
    paddingBottom: "env(safe-area-inset-bottom)"
  },
  bar: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    paddingBlock: "12px",
    paddingInline: "16px"
  },
  title: { flex: 1, margin: 0, fontSize: "20px", fontWeight: 750, minWidth: 0 },
  barButton: {
    appearance: "none",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    minWidth: "40px",
    height: "40px",
    paddingInline: "12px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 650,
    cursor: "pointer"
  },
  barButtonOn: { backgroundColor: colors.accent, color: colors.accentInk },
  scroll: { flex: 1, overflowY: "auto", paddingInline: "16px", paddingBottom: "24px" },
  search: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    height: "44px",
    paddingInline: "14px",
    boxSizing: "border-box",
    borderRadius: shape.radiusControl,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderColor: { default: colors.line, ":focus-within": colors.accent },
    backgroundColor: colors.raised,
    color: colors.inkFaint
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    borderWidth: 0,
    outline: "none",
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "16px",
    "::placeholder": { color: colors.inkFaint }
  },
  heading: {
    marginTop: "20px",
    marginBottom: "10px",
    color: colors.inkSoft,
    fontSize: "12px",
    fontWeight: 750,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },
  grid: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px" },
  tile: {
    appearance: "none",
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    paddingBlock: "14px",
    paddingInline: "6px",
    borderWidth: 0,
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    boxShadow: `0 0 0 1px ${colors.line}`,
    color: colors.ink,
    fontFamily: "inherit",
    cursor: "pointer",
    minWidth: 0
  },
  tileName: {
    width: "100%",
    fontSize: "13px",
    fontWeight: 650,
    textAlign: "center",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  },
  tileUsual: {
    width: "100%",
    marginTop: "-6px",
    color: colors.inkFaint,
    fontSize: "11px",
    textAlign: "center",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap"
  },
  pin: { position: "absolute", top: "8px", right: "8px", color: colors.accent },
  tileTools: { display: "flex", gap: "6px" },
  tool: {
    appearance: "none",
    paddingBlock: "4px",
    paddingInline: "8px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "12px",
    fontWeight: 650,
    cursor: "pointer"
  },
  mark: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
    borderRadius: "28%",
    width: "var(--size)",
    height: "var(--size)",
    fontWeight: 750
  },
  image: { width: "100%", height: "100%", objectFit: "cover", backgroundColor: "#fff" },
  initials: {
    backgroundColor: "hsl(var(--hue) 42% 46%)",
    color: "#fff",
    fontSize: "calc(var(--size) * 0.38)"
  },
  emoji: { backgroundColor: colors.empty, fontSize: "calc(var(--size) * 0.56)" },
  list: { display: "flex", flexDirection: "column", gap: "8px" },
  row: {
    appearance: "none",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    paddingBlock: "10px",
    paddingInline: "12px",
    borderWidth: 0,
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    boxShadow: `0 0 0 1px ${colors.line}`,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "16px",
    textAlign: "left",
    cursor: "pointer"
  },
  rowName: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  rowHint: { color: colors.inkFaint, fontSize: "13px" },
  hint: { marginTop: "14px", color: colors.inkSoft, fontSize: "13px", lineHeight: 1.45 },
  wideButton: {
    appearance: "none",
    width: "100%",
    marginTop: "14px",
    height: "46px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: colors.empty,
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 700,
    cursor: "pointer"
  },
  who: { display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 },
  amountBox: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "12px",
    paddingBlock: "18px",
    marginBottom: "12px"
  },
  amount: {
    width: "100%",
    boxSizing: "border-box",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "46px",
    fontWeight: 750,
    fontVariantNumeric: "tabular-nums",
    textAlign: "center",
    outline: "none"
  },
  outflow: { color: colors.clay },
  inflow: { color: colors.sage },
  direction: {
    display: "inline-flex",
    padding: "4px",
    gap: "4px",
    borderRadius: "999px",
    backgroundColor: colors.empty
  },
  choice: {
    appearance: "none",
    paddingBlock: "8px",
    paddingInline: "18px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: "transparent",
    color: colors.inkSoft,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer"
  },
  choiceOn: { backgroundColor: colors.raised, color: colors.ink, boxShadow: colors.shadow },
  card: {
    display: "flex",
    flexDirection: "column",
    borderRadius: shape.radiusRow,
    backgroundColor: colors.raised,
    boxShadow: `0 0 0 1px ${colors.line}`,
    overflow: "hidden"
  },
  field: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minHeight: "54px",
    paddingInline: "14px",
    borderTopWidth: { default: "1px", ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: colors.line
  },
  fieldLabel: { width: "84px", flexShrink: 0, color: colors.inkSoft, fontSize: "14px" },
  fieldBody: { flex: 1, minWidth: 0 },
  plain: {
    width: "100%",
    boxSizing: "border-box",
    height: "40px",
    borderWidth: 0,
    backgroundColor: "transparent",
    color: colors.ink,
    fontFamily: "inherit",
    fontSize: "16px",
    outline: "none"
  },
  error: { margin: 0, marginTop: "10px", color: colors.clay, fontSize: "14px", fontWeight: 650 },
  footer: { paddingBlock: "12px", paddingInline: "16px", backgroundColor: colors.bg },
  save: {
    appearance: "none",
    width: "100%",
    height: "54px",
    borderWidth: 0,
    borderRadius: "999px",
    backgroundColor: colors.accent,
    color: colors.accentInk,
    fontFamily: "inherit",
    fontSize: "18px",
    fontWeight: 750,
    cursor: "pointer"
  },
  preview: { display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", paddingBlock: "18px" },
  emojis: { display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "10px" },
  emojiChoice: {
    appearance: "none",
    width: "46px",
    height: "46px",
    borderWidth: 0,
    borderRadius: "14px",
    backgroundColor: colors.raised,
    boxShadow: `0 0 0 1px ${colors.line}`,
    fontSize: "24px",
    cursor: "pointer"
  },
  section: { marginTop: "18px", display: "flex", flexDirection: "column", gap: "8px" }
})

export type Look =
  | { readonly _tag: "Image"; readonly image: string }
  | { readonly _tag: "Emoji"; readonly emoji: string }
  | { readonly _tag: "Initials"; readonly letters: string; readonly hue: number }

export const PayeeMark = <M>(h: HtmlBuilder<M>, look: Look, size: number): Html => {
  const sized = { "--size": `${String(size)}px` }

  if (look._tag === "Image")
    return h.span(
      [...sxv(h, sized, styles.mark), h.AriaHidden(true)],
      [h.img([...sx(h, styles.image), h.Src(look.image), h.Alt("")])]
    )

  if (look._tag === "Emoji")
    return h.span([...sxv(h, sized, styles.mark, styles.emoji), h.AriaHidden(true)], [look.emoji])

  return h.span(
    [...sxv(h, { ...sized, "--hue": String(look.hue) }, styles.mark, styles.initials), h.AriaHidden(true)],
    [look.letters]
  )
}

export type TileView = {
  readonly id: string
  readonly name: string
  readonly look: Look
  readonly pinned: boolean
  readonly usual: string
}

export type GridProps<M> = {
  readonly query: string
  readonly tiles: ReadonlyArray<TileView>
  readonly matches: ReadonlyArray<TileView>
  readonly editing: boolean
  readonly missingIcons: number
  readonly messages: {
    readonly search: (text: string) => M
    readonly choose: (id: string) => M
    readonly chooseTyped: M
    readonly toggleEditing: M
    readonly pin: (id: string) => M
    readonly unpin: (id: string) => M
    readonly editIcon: (id: string) => M
    readonly findIcons: M
    readonly close: M
    readonly focus: MountAction<M>
  }
}

const bar = <M>(h: HtmlBuilder<M>, title: string, left: Html, right: ReadonlyArray<Html>): Html =>
  h.div(sx(h, styles.bar), [left, h.h2(sx(h, styles.title), [title]), ...right])

const roundButton = <M>(h: HtmlBuilder<M>, label: string, icon: Parameters<typeof Icon>[1]["name"], onPress: M): Html =>
  h.button(
    [...sx(h, styles.barButton), h.Type("button"), h.AriaLabel(label), h.OnClick(onPress)],
    [Icon(h, { name: icon, size: 18 })]
  )

const tile = <M>(h: HtmlBuilder<M>, props: GridProps<M>, view: TileView): Html =>
  props.editing
    ? h.div(
        [...sx(h, styles.tile), h.Role("group"), h.AriaLabel(view.name)],
        [
          PayeeMark(h, view.look, 52),
          h.span(sx(h, styles.tileName), [view.name]),
          h.div(sx(h, styles.tileTools), [
            h.button(
              [
                ...sx(h, styles.tool),
                h.Type("button"),
                h.AriaLabel(`${view.pinned ? "Unpin" : "Pin"} ${view.name}`),
                h.OnClick(view.pinned ? props.messages.unpin(view.id) : props.messages.pin(view.id))
              ],
              [view.pinned ? "Unpin" : "Pin"]
            ),
            h.button(
              [
                ...sx(h, styles.tool),
                h.Type("button"),
                h.AriaLabel(`Icon for ${view.name}`),
                h.OnClick(props.messages.editIcon(view.id))
              ],
              ["Icon"]
            )
          ])
        ]
      )
    : h.button(
        [...sx(h, styles.tile), h.Type("button"), h.OnClick(props.messages.choose(view.id))],
        [
          ...(view.pinned
            ? [h.span([...sx(h, styles.pin), h.AriaHidden(true)], [Icon(h, { name: "pin", size: 12 })])]
            : []),
          PayeeMark(h, view.look, 52),
          h.span(sx(h, styles.tileName), [view.name]),
          h.span(sx(h, styles.tileUsual), [view.usual])
        ]
      )

const matchRow = <M>(h: HtmlBuilder<M>, props: GridProps<M>, view: TileView): Html =>
  h.button(
    [...sx(h, styles.row), h.Type("button"), h.OnClick(props.messages.choose(view.id))],
    [
      PayeeMark(h, view.look, 36),
      h.span(sx(h, styles.rowName), [view.name]),
      h.span(sx(h, styles.rowHint), [view.usual])
    ]
  )

const typedRow = <M>(h: HtmlBuilder<M>, props: GridProps<M>): ReadonlyArray<Html> => {
  const name = props.query.trim()

  if (props.matches.some((view) => view.name.toLowerCase() === name.toLowerCase())) return []

  return [
    h.button(
      [...sx(h, styles.row), h.Type("button"), h.OnClick(props.messages.chooseTyped)],
      [
        PayeeMark(h, { _tag: "Initials", letters: "+", hue: 140 }, 36),
        h.span(sx(h, styles.rowName), [name]),
        h.span(sx(h, styles.rowHint), ["New payee"])
      ]
    )
  ]
}

const searchKeys =
  <M>(props: GridProps<M>) =>
  (key: string): Option.Option<M> => {
    if (key === "Escape") return Option.some(props.messages.close)

    if (key !== "Enter") return Option.none()
    const first = props.matches[0]

    return Option.some(first === undefined ? props.messages.chooseTyped : props.messages.choose(first.id))
  }

const findIcons = <M>(h: HtmlBuilder<M>, props: GridProps<M>): ReadonlyArray<Html> =>
  props.editing && props.missingIcons > 0
    ? [
        h.button(
          [...sx(h, styles.wideButton), h.Type("button"), h.OnClick(props.messages.findIcons)],
          [`Find missing icons (${String(props.missingIcons)})`]
        ),
        h.p(sx(h, styles.hint), [
          "Each icon is fetched once from the payee's own website by your server, and kept with your budget."
        ])
      ]
    : []

export const QuickEntryGrid = <M>(h: HtmlBuilder<M>, props: GridProps<M>): Html =>
  h.div(
    [...sx(h, styles.screen), h.Role("dialog"), h.AriaLabel("New transaction")],
    [
      bar(h, "New transaction", roundButton(h, "Close", "x", props.messages.close), [
        h.button(
          [
            ...sx(h, styles.barButton, props.editing && styles.barButtonOn),
            h.Type("button"),
            h.AriaPressed(props.editing ? "true" : "false"),
            h.OnClick(props.messages.toggleEditing)
          ],
          [props.editing ? "Done" : "Edit"]
        )
      ]),
      h.div(sx(h, styles.scroll), [
        h.label(sx(h, styles.search), [
          Icon(h, { name: "search", size: 16 }),
          h.input([
            ...sx(h, styles.searchInput),
            h.Type("text"),
            h.Role("searchbox"),
            h.AriaLabel("Who did you pay?"),
            h.Placeholder("Who did you pay?"),
            h.Autocomplete("off"),
            h.Value(props.query),
            h.OnInput(props.messages.search),
            h.OnKeyDownPreventDefault(searchKeys(props)),
            h.OnMount(props.messages.focus)
          ])
        ]),
        ...(props.query.trim() === ""
          ? [
              h.p(sx(h, styles.heading), [
                props.editing ? "Pin payees and choose their icons" : "Pinned and most used"
              ]),
              h.div(
                [...sx(h, styles.grid), h.Role("group"), h.AriaLabel("Payees")],
                props.tiles.map((view) => tile(h, props, view))
              ),
              ...findIcons(h, props)
            ]
          : [
              h.div(
                [...sx(h, styles.list), h.Role("group"), h.AriaLabel("Matching payees")],
                [...props.matches.map((view) => matchRow(h, props, view)), ...typedRow(h, props)]
              )
            ])
      ])
    ]
  )

export type Direction = "outflow" | "inflow"

export type EntryProps<M> = {
  readonly payee: string
  readonly look: Look
  readonly amount: string
  readonly direction: Direction
  readonly picker: CategoryPickerProps<M>
  readonly accounts: ReadonlyArray<{ readonly value: string; readonly label: string }>
  readonly accountId: string
  readonly date: string
  readonly memo: string
  readonly cleared: boolean
  readonly error: string | null
  readonly saving: boolean
  readonly messages: {
    readonly back: M
    readonly amount: (text: string) => M
    readonly direction: (direction: Direction) => M
    readonly account: (id: string) => M
    readonly date: (text: string) => M
    readonly memo: (text: string) => M
    readonly toggleCleared: M
    readonly save: M
    readonly focus: MountAction<M>
  }
}

const directionChoice = <M>(h: HtmlBuilder<M>, props: EntryProps<M>, value: Direction, label: string): Html =>
  h.button(
    [
      ...sx(h, styles.choice, props.direction === value && styles.choiceOn),
      h.Type("button"),
      h.AriaPressed(props.direction === value ? "true" : "false"),
      h.OnClick(props.messages.direction(value))
    ],
    [label]
  )

const field = <M>(h: HtmlBuilder<M>, label: string, body: Html): Html =>
  h.div(sx(h, styles.field), [h.span(sx(h, styles.fieldLabel), [label]), h.div(sx(h, styles.fieldBody), [body])])

const enterKeys =
  <M>(props: EntryProps<M>) =>
  (key: string): Option.Option<M> =>
    key === "Enter" ? Option.some(props.messages.save) : Option.none()

export const QuickEntryForm = <M>(h: HtmlBuilder<M>, props: EntryProps<M>): Html =>
  h.div(
    [...sx(h, styles.screen), h.Role("dialog"), h.AriaLabel(`New transaction for ${props.payee}`)],
    [
      h.div(sx(h, styles.bar), [
        roundButton(h, "Back to payees", "chevronLeft", props.messages.back),
        h.div(sx(h, styles.who), [PayeeMark(h, props.look, 40), h.h2(sx(h, styles.title), [props.payee])])
      ]),
      h.div(sx(h, styles.scroll), [
        h.div(sx(h, styles.amountBox), [
          h.input([
            ...sx(h, styles.amount, props.direction === "outflow" ? styles.outflow : styles.inflow),
            h.Type("text"),
            h.InputMode("decimal"),
            h.AriaLabel("Amount"),
            h.Placeholder("0.00"),
            h.Autocomplete("off"),
            h.Value(props.amount),
            h.OnInput(props.messages.amount),
            h.OnKeyDownPreventDefault(enterKeys(props)),
            h.OnMount(props.messages.focus)
          ]),
          h.div(
            [...sx(h, styles.direction), h.Role("group"), h.AriaLabel("Money")],
            [directionChoice(h, props, "outflow", "Spent"), directionChoice(h, props, "inflow", "Received")]
          )
        ]),
        h.div(sx(h, styles.card), [
          field(h, "Category", CategoryPicker(h, props.picker)),
          field(
            h,
            "Account",
            h.select(
              [...sx(h, styles.plain), h.AriaLabel("Account"), h.OnChange(props.messages.account)],
              props.accounts.map((account) =>
                h.option([h.Value(account.value), h.Selected(account.value === props.accountId)], [account.label])
              )
            )
          ),
          field(
            h,
            "Date",
            h.input([
              ...sx(h, styles.plain),
              h.Type("date"),
              h.AriaLabel("Date"),
              h.Value(props.date),
              h.OnInput(props.messages.date)
            ])
          ),
          field(
            h,
            "Memo",
            h.input([
              ...sx(h, styles.plain),
              h.Type("text"),
              h.AriaLabel("Memo"),
              h.Placeholder("Optional"),
              h.Value(props.memo),
              h.OnInput(props.messages.memo),
              h.OnKeyDownPreventDefault(enterKeys(props))
            ])
          ),
          field(
            h,
            "Cleared",
            Toggle(h, { label: "Cleared", on: props.cleared, onToggle: props.messages.toggleCleared })
          )
        ]),
        ...(props.error === null ? [] : [h.p([...sx(h, styles.error), h.Role("alert")], [props.error])])
      ]),
      h.div(sx(h, styles.footer), [
        h.button(
          [...sx(h, styles.save), h.Type("button"), h.Disabled(props.saving), h.OnClick(props.messages.save)],
          [props.saving ? "Saving…" : "Save"]
        )
      ])
    ]
  )

export type IconEditorProps<M> = {
  readonly name: string
  readonly look: Look
  readonly site: Form.Text
  readonly emojis: ReadonlyArray<string>
  readonly messages: {
    readonly site: (text: string) => M
    readonly leaveSite: M
    readonly useSite: M
    readonly emoji: (emoji: string) => M
    readonly useDefault: M
    readonly close: M
  }
}

export const IconEditor = <M>(h: HtmlBuilder<M>, props: IconEditorProps<M>): Html =>
  h.div(
    [...sx(h, styles.screen), h.Role("dialog"), h.AriaLabel(`Icon for ${props.name}`)],
    [
      bar(h, "Icon", roundButton(h, "Back to payees", "chevronLeft", props.messages.close), []),
      h.div(sx(h, styles.scroll), [
        h.div(sx(h, styles.preview), [PayeeMark(h, props.look, 84), h.span(sx(h, styles.title), [props.name])]),
        h.div(sx(h, styles.section), [
          h.p(sx(h, styles.heading), ["The website's own icon"]),
          ...TextControl(h, {
            inputLabel: "Website",
            field: props.site,
            placeholder: "loblaws.ca",
            onChange: props.messages.site,
            onLeave: props.messages.leaveSite,
            action: h.button([...sx(h, styles.tool), h.Type("button"), h.OnClick(props.messages.useSite)], ["Use"])
          })
        ]),
        h.div(sx(h, styles.section), [
          h.p(sx(h, styles.heading), ["Or an emoji"]),
          h.div(
            [...sx(h, styles.emojis), h.Role("group"), h.AriaLabel("Emojis")],
            props.emojis.map((emoji) =>
              h.button(
                [
                  ...sx(h, styles.emojiChoice),
                  h.Type("button"),
                  h.AriaLabel(`Use ${emoji}`),
                  h.OnClick(props.messages.emoji(emoji))
                ],
                [emoji]
              )
            )
          )
        ]),
        h.button(
          [...sx(h, styles.wideButton), h.Type("button"), h.OnClick(props.messages.useDefault)],
          ["Use the default"]
        )
      ])
    ]
  )
