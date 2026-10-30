import { Effect } from "effect"
import * as Handler from "@sth-life/framework/Handler.ts"
import * as Transport from "@sth-life/framework/Transport.ts"
import { ConnectYnab, GetYnabCopy, StartYnabCopy, SyncFromYnab, YnabApi, YnabTools } from "./contract.ts"
import * as Steps from "./steps.ts"

export const getYnabCopy = Handler.prepared(GetYnabCopy, Steps.connection, Steps.ynabCopy)

export const connectYnab = Handler.prepared(ConnectYnab, Steps.connect, (_, connected) => Effect.succeed(connected))

export const startYnabCopy = Handler.prepared(StartYnabCopy, Steps.requireConnection, (input) => Steps.startCopy(input))

export const syncFromYnab = Handler.prepared(SyncFromYnab, Steps.syncNow, () => Effect.void)

export const YnabHandlers = YnabApi.toLayer({
  GetYnabCopy: getYnabCopy.run,
  ConnectYnab: connectYnab.run,
  StartYnabCopy: startYnabCopy.run,
  SyncFromYnab: syncFromYnab.run
})

export const YnabToolHandlers = YnabTools.toLayer(
  Effect.all({
    GetYnabCopy: Transport.tool(getYnabCopy),
    ConnectYnab: Transport.tool(connectYnab),
    StartYnabCopy: Transport.tool(startYnabCopy),
    SyncFromYnab: Transport.tool(syncFromYnab)
  })
)
