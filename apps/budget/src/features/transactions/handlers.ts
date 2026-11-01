import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import {
  AddPayee,
  ApproveTransactions,
  ClearTransactions,
  EditTransaction,
  FlagTransactions,
  RecordTransfer,
  DeleteTransactions,
  ListPayees,
  ListTransactions,
  RecordTransaction,
  RenamePayee,
  EnterScheduled,
  ListScheduled,
  ScheduleTransaction,
  ReconcileAccount,
  AutoAssign,
  FetchSiteIcons,
  PinPayee,
  SetPayeeIcon,
  UnpinPayee,
  TransactionsApi,
  TransactionsTools
} from "./contract.ts"
import * as Icons from "./icons.ts"
import * as Steps from "./steps.ts"

export const listPayees = Handler.make(ListPayees, Steps.listPayees)

export const addPayee = Handler.make(AddPayee, Steps.addPayee)

export const renamePayee = Handler.make(RenamePayee, Steps.renamePayee)

export const recordTransaction = Handler.make(RecordTransaction, Steps.recordTransaction)

export const scheduleTransaction = Handler.make(ScheduleTransaction, Steps.scheduleTransaction)

export const listScheduled = Handler.make(ListScheduled, Steps.listScheduled)

export const enterScheduled = Handler.make(EnterScheduled, Steps.enterScheduled)

export const reconcileAccount = Handler.make(ReconcileAccount, Steps.reconcileAccount)

export const listTransactions = Handler.make(ListTransactions, Steps.listTransactions)

export const deleteTransactions = Handler.make(DeleteTransactions, Steps.deleteTransactions)

export const editTransaction = Handler.make(EditTransaction, Steps.editTransaction)

export const clearTransactions = Handler.make(ClearTransactions, Steps.clearTransactions)

export const approveTransactions = Handler.make(ApproveTransactions, Steps.approveTransactions)

export const flagTransactions = Handler.make(FlagTransactions, Steps.flagTransactions)

export const recordTransfer = Handler.make(RecordTransfer, Steps.recordTransfer)

export const autoAssign = Handler.make(AutoAssign, Steps.autoAssign)

export const pinPayee = Handler.make(PinPayee, Steps.pinPayee)

export const unpinPayee = Handler.make(UnpinPayee, Steps.unpinPayee)

export const setPayeeIcon = Handler.make(SetPayeeIcon, Steps.setPayeeIcon)

export const fetchSiteIcons = Handler.make(FetchSiteIcons, Icons.fetchSiteIcons)

export const TransactionsHandlers = TransactionsApi.toLayer({
  ListPayees: listPayees.run,
  AddPayee: addPayee.run,
  RenamePayee: renamePayee.run,
  RecordTransaction: recordTransaction.run,
  ScheduleTransaction: scheduleTransaction.run,
  ListScheduled: listScheduled.run,
  EnterScheduled: enterScheduled.run,
  ReconcileAccount: reconcileAccount.run,
  ListTransactions: listTransactions.run,
  DeleteTransactions: deleteTransactions.run,
  EditTransaction: editTransaction.run,
  ClearTransactions: clearTransactions.run,
  ApproveTransactions: approveTransactions.run,
  FlagTransactions: flagTransactions.run,
  RecordTransfer: recordTransfer.run,
  AutoAssign: autoAssign.run,
  PinPayee: pinPayee.run,
  UnpinPayee: unpinPayee.run,
  SetPayeeIcon: setPayeeIcon.run,
  FetchSiteIcons: fetchSiteIcons.run
})

export const TransactionsToolHandlers = TransactionsTools.toLayer(
  Effect.all({
    ListPayees: Transport.tool(listPayees),
    AddPayee: Transport.tool(addPayee),
    RenamePayee: Transport.tool(renamePayee),
    RecordTransaction: Transport.tool(recordTransaction),
    ScheduleTransaction: Transport.tool(scheduleTransaction),
    ListScheduled: Transport.tool(listScheduled),
    EnterScheduled: Transport.tool(enterScheduled),
    ReconcileAccount: Transport.tool(reconcileAccount),
    ListTransactions: Transport.tool(listTransactions),
    DeleteTransactions: Transport.tool(deleteTransactions),
    EditTransaction: Transport.tool(editTransaction),
    ClearTransactions: Transport.tool(clearTransactions),
    ApproveTransactions: Transport.tool(approveTransactions),
    FlagTransactions: Transport.tool(flagTransactions),
    RecordTransfer: Transport.tool(recordTransfer),
    AutoAssign: Transport.tool(autoAssign),
    PinPayee: Transport.tool(pinPayee),
    UnpinPayee: Transport.tool(unpinPayee),
    SetPayeeIcon: Transport.tool(setPayeeIcon),
    FetchSiteIcons: Transport.tool(fetchSiteIcons)
  })
)
