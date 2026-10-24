import * as Handler from "@sth-life/framework/Handler.ts"
import { ExportData, ImportData } from "./contract.ts"
import * as Steps from "./steps.ts"

export const exportData = Handler.make(ExportData, Steps.exportData)

export const importData = Handler.prepared(ImportData, Steps.readBackup, Steps.importData)
