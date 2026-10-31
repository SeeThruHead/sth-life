import { History } from "@sth-life/framework/client/api/History.ts"
import { combined } from "@sth-life/framework/Reversal.ts"
import * as Configuration from "../../domains/configuration/Reversal.ts"
import * as Transactions from "../../domains/transactions/Reversal.ts"

export const reverse = combined(Configuration.reverse, Transactions.reverse)

export const layer = History.layer(reverse)
