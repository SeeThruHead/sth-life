import { Effect } from "effect"
import * as Transport from "@sth-life/framework/Transport.ts"
import { BackupApi, BackupTools } from "./contract.ts"
import * as Handler from "@sth-life/framework/Handler.ts"
import { ExportData, ImportData } from "./contract.ts"
import * as Steps from "./steps.ts"

export const exportData = Handler.make(ExportData, Steps.exportData)

export const importData = Handler.prepared(ImportData, Steps.readBackup, Steps.importData)

export const BackupHandlers = BackupApi.toLayer({
  ExportData: exportData.run,
  ImportData: importData.run
})

export const BackupToolHandlers = BackupTools.toLayer(
  Effect.all({
    ExportData: Transport.tool(exportData),
    ImportData: Transport.tool(importData)
  })
)
