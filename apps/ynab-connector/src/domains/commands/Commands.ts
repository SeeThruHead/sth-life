import { Context, Effect, Layer, Option } from "effect"
import { BudgetRefused } from "@sth-life/budget-contract/Budget.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import type { CategoryGroup } from "@sth-life/ynab/YnabClient.ts"
import { CommandRepo } from "./CommandRepo.ts"

export type Account = { readonly person: string; readonly token: string; readonly planId: string }

export type Assigning = {
  readonly commandId: string
  readonly categoryId: string
  readonly month: string
  readonly change: number
}

const refused = (error: { readonly message: string }) => new BudgetRefused({ reason: error.message })

const live = (each: { readonly hidden: boolean; readonly deleted: boolean }): boolean => !each.hidden && !each.deleted

const named = (groups: ReadonlyArray<CategoryGroup>, group: string, name: string) => {
  const found = groups.filter(live).find((each) => each.name === group)

  return {
    groupId: found?.id,
    categoryId: found?.categories.filter(live).find((each) => each.name === name)?.id
  }
}

export class Commands extends Context.Service<
  Commands,
  {
    assign(account: Account, assigning: Assigning): Effect.Effect<number, BudgetRefused>
    ensureCategory(account: Account, group: string, name: string): Effect.Effect<string, BudgetRefused>
  }
>()("ynab/domains/commands/Commands") {
  static readonly layerNoDeps: Layer.Layer<Commands, never, CommandRepo | YnabClient> = Layer.effect(
    Commands,
    Effect.gen(function* () {
      const repo = yield* CommandRepo
      const ynab = yield* YnabClient

      const assignedNow = Effect.fnUntraced(function* (account: Account, month: string, categoryId: string) {
        const detail = yield* ynab.month(account.token, account.planId, month).pipe(Effect.mapError(refused))

        const category = yield* Effect.fromOption(
          Option.fromNullishOr(detail.categories.find((each) => each.id === categoryId))
        ).pipe(Effect.mapError(() => new BudgetRefused({ reason: "that category isn't in the budget" })))

        return category.budgeted
      })

      const planned = Effect.fnUntraced(function* (account: Account, assigning: Assigning) {
        const recorded = yield* repo.assigned(account.person, assigning.commandId)

        if (Option.isSome(recorded)) return recorded.value.assigned
        const target = (yield* assignedNow(account, assigning.month, assigning.categoryId)) + assigning.change
        yield* repo.recordAssigned({ person: account.person, ...assigning, assigned: target }).pipe(Effect.orDie)

        return target
      })

      const assign = Effect.fn("Commands.assign")(function* (account: Account, assigning: Assigning) {
        const target = yield* planned(account, assigning)
        yield* ynab
          .setAssigned(account.token, account.planId, assigning.month, assigning.categoryId, target)
          .pipe(Effect.mapError(refused))

        return target
      })

      const ensureCategory = Effect.fn("Commands.ensureCategory")(function* (
        account: Account,
        group: string,
        name: string
      ) {
        const groups = yield* ynab.categories(account.token, account.planId)
        const found = named(groups, group, name)

        if (found.categoryId !== undefined) return found.categoryId
        const groupId = found.groupId ?? (yield* ynab.createCategoryGroup(account.token, account.planId, group))

        return yield* ynab.createCategory(account.token, account.planId, groupId, name)
      }, Effect.mapError(refused))

      return Commands.of({ assign, ensureCategory })
    })
  )
}
