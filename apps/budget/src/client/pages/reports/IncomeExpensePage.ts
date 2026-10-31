import type { Html, HtmlBuilder } from "foldkit/html"
import { defineView } from "foldkit/submodel"
import { IncomeExpenseTable } from "../../components/reports/IncomeExpenseTable.ts"
import type { IncomeExpense } from "../../../domains/transactions/IncomeExpense.ts"
import { incomeExpenseProps } from "./props.ts"
import { Message } from "./update.ts"
import type { Model } from "./update.ts"

export type Props = { readonly report: IncomeExpense<string, string>; readonly ui: Model }

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  IncomeExpenseTable(h, {
    ...incomeExpenseProps(props.report, props.ui),
    messages: {
      toggle: (key) => Message.Toggled({ key }),
      expandAll: Message.ExpandedAll(),
      collapseAll: Message.CollapsedAll({ keys: props.report.groups.map((group) => group.key) })
    }
  })

export const view = defineView<Props, Message>((props, h) => page(props, h))
