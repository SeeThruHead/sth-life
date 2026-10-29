import { TokenApi } from "@sth-life/framework/account/contract.ts"
import { AdminApi } from "@sth-life/framework/AdminBackupContract.ts"
import { ProfileApi } from "../features/account/contract.ts"
import { BackupApi } from "../features/backup/contract.ts"
import { DashboardsApi } from "../features/dashboards/contract.ts"
import { HabitsApi } from "../features/habits/contract.ts"
import { LogApi } from "../features/log/contract.ts"
import { NotificationsApi } from "../features/notifications/contract.ts"
import { ProgressApi } from "../features/progress/contract.ts"
import { RewardsApi } from "../features/rewards/contract.ts"

export const Api = ProfileApi.merge(
  TokenApi,
  AdminApi,
  BackupApi,
  DashboardsApi,
  HabitsApi,
  LogApi,
  NotificationsApi,
  ProgressApi,
  RewardsApi
)
