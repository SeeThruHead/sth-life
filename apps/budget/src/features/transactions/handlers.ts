import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import {
  AddPayee,
  DeleteTransactions,
  ListPayees,
  ListTransactions,
  RecordTransaction,
  RenamePayee,
  TransactionsApi,
  TransactionsTools
} from "./contract.ts"
import * as Steps from "./steps.ts"

export const listPayees = Handler.make(ListPayees, Steps.listPayees)

export const addPayee = Handler.make(AddPayee, Steps.addPayee)

export const renamePayee = Handler.make(RenamePayee, Steps.renamePayee)

export const recordTransaction = Handler.make(RecordTransaction, Steps.recordTransaction)

export const listTransactions = Handler.make(ListTransactions, Steps.listTransactions)

export const deleteTransactions = Handler.make(DeleteTransactions, Steps.deleteTransactions)

export const TransactionsHandlers = TransactionsApi.toLayer({
  ListPayees: listPayees.run,
  AddPayee: addPayee.run,
  RenamePayee: renamePayee.run,
  RecordTransaction: recordTransaction.run,
  ListTransactions: listTransactions.run,
  DeleteTransactions: deleteTransactions.run
})

export const TransactionsToolHandlers = TransactionsTools.toLayer(
  Effect.all({
    ListPayees: Transport.tool(listPayees),
    AddPayee: Transport.tool(addPayee),
    RenamePayee: Transport.tool(renamePayee),
    RecordTransaction: Transport.tool(recordTransaction),
    ListTransactions: Transport.tool(listTransactions),
    DeleteTransactions: Transport.tool(deleteTransactions)
  })
)
