import { assert, describe, it } from "@effect/vitest"
import { Predicate } from "effect"
import * as AdminBackup from "@sth-life/framework/AdminBackupContract.ts"
import { TokenApi } from "@sth-life/framework/account/contract.ts"
import * as Account from "../features/account/contract.ts"
import * as Backup from "../features/backup/contract.ts"
import * as Dashboards from "../features/dashboards/contract.ts"
import * as Habits from "../features/habits/contract.ts"
import * as Log from "../features/log/contract.ts"
import * as Notifications from "../features/notifications/contract.ts"
import * as Progress from "../features/progress/contract.ts"
import * as RewardActions from "../features/rewards/contract.ts"
import { Api } from "./Api.ts"
import { declaration } from "./Definition.ts"

const isAction = (value: unknown): value is { readonly name: string } =>
  Predicate.hasProperty(value, "rpc") && Predicate.hasProperty(value, "tool") && Predicate.hasProperty(value, "name")

const actions = [AdminBackup, Account, Backup, Dashboards, Habits, Log, Notifications, Progress, RewardActions]
  .flatMap((contract) => Object.values(contract).filter(isAction))
  .map((action) => action.name)
  .concat([...TokenApi.requests.keys()])
  .toSorted()

const browserOnly = new Set([
  "CreateApiToken",
  "RevokeApiToken",
  "GetPushKey",
  "EnablePush",
  "DisablePush",
  "SyncEntries"
])

describe("actions", () => {
  it("every action in a contract is served over RPC", () => {
    assert.deepStrictEqual([...Api.requests.keys()].toSorted(), actions)
  })

  it("every action is an MCP tool too, except the few only a browser can use", () => {
    assert.deepStrictEqual(
      Object.keys(declaration.tools.tools).toSorted(),
      actions.filter((name) => !browserOnly.has(name))
    )
  })
})
