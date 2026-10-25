import type { Html, HtmlBuilder } from "foldkit/html"
import { SpendingReport } from "../../components/reports/SpendingReport.ts"
import type { SpendingReport as Report } from "../../../domains/transactions/Spending.ts"
import { spendingProps } from "./props.ts"
import type { Message, Model } from "./update.ts"

export type Props = { readonly report: Report<string>; readonly ui: Model }

export const page = (props: Props, h: HtmlBuilder<Message>): Html =>
  SpendingReport(h, spendingProps(props.report, props.ui))
