import { Effect } from "effect"
import type * as Action from "@sth-life/framework/Action.ts"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Today } from "@sth-life/kernel/Today.ts"
import { monthOf } from "../../kernel/Month.ts"
import { Currency, shown } from "../../domains/configuration/Budget.ts"
import { Configuration } from "../../domains/configuration/Configuration.ts"
import type { AddCategory, AddGroup, CreateBudget, GetBudget, OpenAccount, RenameCategory } from "./contract.ts"

export const getBudget = Effect.fnUntraced(function* (input: Action.Input<typeof GetBudget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const setup = yield* configuration.setup(actor.userId)

  return shown(setup, input.withHidden ?? false)
})

export const createBudget = Effect.fnUntraced(function* (input: Action.Input<typeof CreateBudget>) {
  const actor = yield* Actor
  const configuration = yield* Configuration
  const days = yield* Today
  const today = yield* days.of(actor.userId)

  return yield* configuration.createBudget(actor.userId, {
    name: input.name,
    currency: input.currency ?? Currency.make("CAD"),
    firstMonth: input.firstMonth ?? monthOf(today)
  })
})

export const openAccount = Effect.fnUntraced(function* (input: Action.Input<typeof OpenAccount>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.openAccount(actor.userId, input)
})

export const addGroup = Effect.fnUntraced(function* (input: Action.Input<typeof AddGroup>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.addGroup(actor.userId, input.name)
})

export const addCategory = Effect.fnUntraced(function* (input: Action.Input<typeof AddCategory>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.addCategory(actor.userId, input.groupId, input.name)
})

export const renameCategory = Effect.fnUntraced(function* (input: Action.Input<typeof RenameCategory>) {
  const actor = yield* Actor
  const configuration = yield* Configuration

  return yield* configuration.renameCategory(actor.userId, input.categoryId, input.name)
})
