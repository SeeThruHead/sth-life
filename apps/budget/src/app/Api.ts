import { AccountApi } from "@sth-life/framework/account/contract.ts"
import { AdminApi } from "@sth-life/framework/AdminBackupContract.ts"

export const Api = AccountApi.merge(AdminApi)
