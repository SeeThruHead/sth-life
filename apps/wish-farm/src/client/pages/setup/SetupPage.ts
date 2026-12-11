import { Option } from "effect"
import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { Button } from "@sth-life/framework/client/components/controls/Button.ts"
import { Segmented } from "@sth-life/framework/client/components/controls/Segmented.ts"
import { TextField } from "@sth-life/framework/client/components/controls/TextField.ts"
import { Toggle } from "@sth-life/framework/client/components/controls/Toggle.ts"
import { Card } from "@sth-life/framework/client/components/layout/Card.ts"
import { PageHeader } from "@sth-life/framework/client/components/layout/PageHeader.ts"
import { Screen } from "@sth-life/framework/client/components/layout/Screen.ts"
import { Section } from "@sth-life/framework/client/components/layout/Section.ts"
import { Sheet } from "@sth-life/framework/client/components/layout/Sheet.ts"
import { Stack } from "@sth-life/framework/client/components/layout/Stack.ts"
import { SettingRow, SettingText } from "@sth-life/framework/client/components/settings/SettingRow.ts"
import type { Look } from "@sth-life/framework/client/theme/themes.ts"
import { Select } from "@sth-life/framework/client/components/controls/Select.ts"
import { Field as FieldBox, FieldNote } from "@sth-life/framework/client/components/controls/Field.ts"
import { categoryChoices } from "./props.ts"
import type { Props, Row } from "./props.ts"
import { Message } from "./update.ts"
import type { Editor, Field } from "./update.ts"

export type PageProps = Props & { readonly look: Look }

type H = HtmlBuilder<Message>

const group = (h: H, props: PageProps, title: string, rows: ReadonlyArray<Html>): Html =>
  Section(h, { look: props.look, title, spaced: true, children: [Card(h, { look: props.look, children: rows })] })

const hintOf = <Id extends string>(row: Row<Id>): string => (row.linked ? `${row.detail}, from YNAB` : row.detail)

const rowsOf = <Id extends string>(
  h: H,
  rows: ReadonlyArray<Row<Id>>,
  open: (id: Id) => Message,
  extra: (row: Row<Id>, index: number) => ReadonlyArray<Html>
): ReadonlyArray<Html> =>
  rows.map((row, index) =>
    SettingRow(h, {
      first: index === 0,
      children: [
        SettingText(h, { label: row.label, hint: hintOf(row) }),
        Stack(h, {
          direction: "row",
          children: [...extra(row, index), Button(h, { label: "Edit", onPress: open(row.id), tone: "quiet" })]
        })
      ]
    })
  )

const adding = (h: H, first: boolean, label: string, onPress: Message): Html =>
  SettingRow(h, { first, children: [SettingText(h, { label }), Button(h, { label: "Add", onPress })] })

const cash = (h: H, props: PageProps): Html =>
  group(h, props, "Cash", [
    SettingRow(h, {
      first: true,
      children: [
        SettingText(h, { label: "Cash on hand", hint: props.cash }),
        Button(h, { label: "Edit", onPress: Message.OpenedCash(), tone: "quiet" })
      ]
    })
  ])

const incomes = (h: H, props: PageProps): Html =>
  group(h, props, "Income", [
    ...rowsOf(
      h,
      props.incomes,
      (id) => Message.OpenedIncome({ id }),
      () => []
    ),
    adding(h, props.incomes.length === 0, "Pay, a bonus, a refund", Message.OpenedIncome({ id: null }))
  ])

const expenses = (h: H, props: PageProps): Html =>
  group(h, props, "Expenses", [
    ...rowsOf(
      h,
      props.expenses,
      (id) => Message.OpenedExpense({ id }),
      () => []
    ),
    adding(h, props.expenses.length === 0, "A bill, a debt, spending money", Message.OpenedExpense({ id: null }))
  ])

const moves = (h: H, props: PageProps) => (row: Row<Props["wishes"][number]["id"]>, index: number) => [
  ...(index > 0 ? [Button(h, { label: "Up", onPress: Message.MovedWish({ id: row.id, by: -1 }), tone: "quiet" })] : []),
  ...(index < props.wishes.length - 1
    ? [Button(h, { label: "Down", onPress: Message.MovedWish({ id: row.id, by: 1 }), tone: "quiet" })]
    : [])
]

const wishes = (h: H, props: PageProps): Html =>
  group(h, props, "Wishes, in the order they're funded", [
    ...rowsOf(h, props.wishes, (id) => Message.OpenedWish({ id }), moves(h, props)),
    adding(h, props.wishes.length === 0, "Something to save for", Message.OpenedWish({ id: null }))
  ])

const text = (h: H, editor: Editor, field: Field, label: string, placeholder: string, date = false): Html =>
  TextField(h, {
    label,
    inputLabel: label,
    field: editor.texts[field],
    placeholder,
    onChange: (value) => Message.Edited({ field, value }),
    onLeave: Message.Left({ field }),
    ...(date ? { type: "date" as const } : {})
  })

const switchRow = (h: H, label: string, on: boolean, onToggle: Message): Html =>
  SettingRow(h, { children: [SettingText(h, { label }), Toggle(h, { label, on, onToggle })] })

const incomeFields = (h: H, props: PageProps, editor: Extract<Editor, { _tag: "Income" }>): ReadonlyArray<Html> => [
  text(h, editor, "name", "Name", "Pay"),
  text(h, editor, "amount", "Amount", "0.00"),
  Segmented(h, {
    look: props.look,
    label: "How often",
    options: [
      { value: "twiceAMonth", label: "Twice a month" },
      { value: "weekly", label: "Every week" },
      { value: "everyOtherWeek", label: "Every 2 weeks" },
      { value: "monthly", label: "Monthly" },
      { value: "yearly", label: "Yearly" },
      { value: "once", label: "Once" }
    ],
    selected: editor.choice,
    onChoose: (choice) => Message.ChoseIncome({ choice })
  }),
  ...(editor.choice === "twiceAMonth" ? [] : [text(h, editor, "on", "Next on", "", true)]),
  switchRow(h, "Lands the business day before", editor.dayBefore, Message.ToggledDayBefore()),
  switchRow(h, "The amount is an average (tips, shifts)", editor.average, Message.ToggledAverage())
]

const spentFrom = (h: H, editor: Extract<Editor, { _tag: "Expense" }>): ReadonlyArray<Html> => {
  const choices = categoryChoices(editor)

  return choices.length === 0
    ? []
    : [
        FieldBox(h, {
          label: "Spent from in YNAB",
          children: [
            Select(h, {
              label: "Spent from in YNAB",
              options: choices,
              selected: editor.categoryId,
              onChoose: (categoryId) => Message.ChoseCategory({ categoryId })
            }),
            FieldNote(h, {
              text: "Keeping YNAB in step sets this category's target to what this comes to each month, so the money is there to spend."
            })
          ]
        })
      ]
}

const expenseFields = (h: H, props: PageProps, editor: Extract<Editor, { _tag: "Expense" }>): ReadonlyArray<Html> => [
  text(h, editor, "name", "Name", "Rent"),
  Segmented(h, {
    look: props.look,
    label: "Kind",
    options: [
      { value: "bill", label: "Bill" },
      { value: "debt", label: "Debt" },
      { value: "fun", label: "Spending" }
    ],
    selected: editor.kind,
    onChoose: (kind) => Message.ChoseKind({ kind })
  }),
  text(h, editor, "amount", editor.choice === "spreadYearly" ? "Amount a year" : "Amount", "0.00"),
  Segmented(h, {
    look: props.look,
    label: "How often",
    options: [
      { value: "monthly", label: "Monthly" },
      { value: "everyOtherWeek", label: "Every 2 weeks" },
      { value: "yearly", label: "Yearly" },
      { value: "spreadYearly", label: "Spread over the year" },
      { value: "once", label: "Once" }
    ],
    selected: editor.choice,
    onChoose: (choice) => Message.ChoseExpense({ choice })
  }),
  text(h, editor, "on", "Next on", "", true),
  ...(editor.kind === "debt" ? [text(h, editor, "balance", "Balance left", "0.00")] : []),
  ...spentFrom(h, editor)
]

const wishFields = (h: H, props: PageProps, editor: Extract<Editor, { _tag: "Wish" }>): ReadonlyArray<Html> => [
  text(h, editor, "name", "Name", "Tablet"),
  ...(props.debts.length === 0
    ? []
    : [
        Segmented(h, {
          look: props.look,
          label: "What it costs",
          options: [
            { value: "", label: "An amount" },
            ...props.debts.map((debt) => ({ value: debt.id, label: `Pay off ${debt.label}` }))
          ],
          selected: editor.payoff,
          onChoose: (expenseId) => Message.ChosePayoff({ expenseId })
        })
      ]),
  ...(editor.payoff === "" ? [text(h, editor, "cost", "Cost", "0.00")] : []),
  switchRow(h, "Has a deadline", editor.hasDeadline, Message.ToggledDeadline()),
  ...(editor.hasDeadline ? [text(h, editor, "deadline", "Deadline", "", true)] : []),
  switchRow(h, "Starts later", editor.hasStart, Message.ToggledStart()),
  ...(editor.hasStart ? [text(h, editor, "starts", "Starts on", "", true)] : [])
]

const fieldsOf = (h: H, props: PageProps, editor: Editor): ReadonlyArray<Html> => {
  if (editor._tag === "Income") return incomeFields(h, props, editor)

  if (editor._tag === "Expense") return expenseFields(h, props, editor)

  if (editor._tag === "Wish") return wishFields(h, props, editor)

  return [text(h, editor, "cash", "Cash on hand", "0.00"), text(h, editor, "floor", "Never go below", "0.00")]
}

const titleOf = (editor: Editor): string => {
  if (editor._tag === "Cash") return "Cash"

  return `${editor.id === null ? "New" : "Edit"} ${editor._tag.toLowerCase()}`
}

const removable = (editor: Editor): boolean => editor._tag !== "Cash" && editor.id !== null

const removeLabel = (editor: Editor): string => (editor._tag === "Wish" ? "Bought it" : "Remove")

const editorPanel = (h: H, props: PageProps, editor: Editor): Html =>
  Sheet(h, {
    label: titleOf(editor),
    children: [
      Stack(h, {
        children: [
          SettingText(h, { label: titleOf(editor) }),
          ...fieldsOf(h, props, editor),
          Stack(h, {
            direction: "row",
            children: [
              Button(h, { label: "Save", onPress: Message.Saved() }),
              Button(h, { label: "Cancel", onPress: Message.Cancelled(), tone: "quiet" }),
              ...(removable(editor)
                ? [Button(h, { label: removeLabel(editor), onPress: Message.Removed(), tone: "danger" })]
                : []),
              ...(removable(editor) && editor._tag === "Wish"
                ? [Button(h, { label: "Drop it", onPress: Message.Dropped(), tone: "quiet" })]
                : [])
            ]
          })
        ]
      })
    ]
  })

export const page = (props: PageProps, h: H): Html =>
  Screen(h, {
    children: [
      PageHeader(h, { look: props.look, title: "Setup" }),
      ...Option.match(props.editor, { onNone: () => [], onSome: (editor) => [editorPanel(h, props, editor)] }),
      cash(h, props),
      incomes(h, props),
      expenses(h, props),
      wishes(h, props)
    ]
  })

export const view = defineView<PageProps, Message>(page)
