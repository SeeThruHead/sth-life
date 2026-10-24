import { Toolkit } from "effect/ai"
import { GetProfile, UpdatePreferences } from "../features/account/contract.ts"
import { AdminStatus, BackUpNow, RestoreBackup } from "@sth-life/framework/AdminBackupContract.ts"
import { ExportData, ImportData } from "../features/backup/contract.ts"
import { CreateBoard, DeleteBoard, ListBoards, SaveBoard } from "../features/dashboards/contract.ts"
import {
  ArchiveHabit,
  RemoveGroup,
  SaveGroup,
  CreateCategory,
  CreateHabit,
  ListHabits,
  UpdateCategory,
  UpdateHabit
} from "../features/habits/contract.ts"
import { GetCounts, LogHabit, UndoEntry, UndoLast } from "../features/log/contract.ts"
import { SendTestNotification } from "../features/notifications/contract.ts"
import { GetProgress, SendReminder } from "../features/progress/contract.ts"

export const Tools = Toolkit.make(
  GetProfile.tool,
  UpdatePreferences.tool,
  CreateCategory.tool,
  UpdateCategory.tool,
  CreateHabit.tool,
  UpdateHabit.tool,
  ArchiveHabit.tool,
  SaveGroup.tool,
  RemoveGroup.tool,
  ListHabits.tool,
  LogHabit.tool,
  UndoEntry.tool,
  UndoLast.tool,
  GetCounts.tool,
  GetProgress.tool,
  ListBoards.tool,
  CreateBoard.tool,
  SaveBoard.tool,
  DeleteBoard.tool,
  SendTestNotification.tool,
  SendReminder.tool,
  ExportData.tool,
  AdminStatus.tool,
  BackUpNow.tool,
  RestoreBackup.tool,
  ImportData.tool
)
