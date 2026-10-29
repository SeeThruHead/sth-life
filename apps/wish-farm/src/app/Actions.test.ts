import { assert, describe, it } from "@effect/vitest"
import { Predicate } from "effect"
import * as AdminBackup from "@sth-life/framework/AdminBackupContract.ts"
import * as Account from "@sth-life/framework/account/contract.ts"
import * as Plan from "../features/plan/contract.ts"
import * as Budget from "../features/budget/contract.ts"
import * as RewardActions from "../features/rewards/contract.ts"
import { Api } from "./Api.ts"
import { declaration } from "./Definition.ts"

const isAction = (value: unknown): value is { readonly name: string } =>
  Predicate.hasProperty(value, "rpc") && Predicate.hasProperty(value, "tool") && Predicate.hasProperty(value, "name")

const actions = [AdminBackup, Account, Plan, Budget, RewardActions]
  .flatMap((contract) => Object.values(contract).filter(isAction))
  .map((action) => action.name)
  .toSorted()

const browserOnly = new Set(["CreateApiToken", "RevokeApiToken"])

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
