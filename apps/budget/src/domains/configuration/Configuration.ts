import { Array, Context, Effect, Layer, Option } from "effect"
import type { SecureRandom } from "effect/crypto"
import { newId } from "@sth-life/kernel/NewId.ts"
import { AccountId, CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import type { UserId } from "../../kernel/Ids.ts"
import type { Month } from "../../kernel/Month.ts"
import { AccountClosed, AccountNotFound } from "./Account.ts"
import type { Account, AccountKind, AccountName } from "./Account.ts"
import { BeforeBudget, BudgetExists, NoBudget, Position, budgets, nextPosition } from "./Budget.ts"
import type { BudgetName, BudgetSetup, Currency } from "./Budget.ts"
import { CategoryNotFound, GroupNotFound } from "./Category.ts"
import type { CategoryEntry, CategoryGroup, CategoryName, GroupEntry, GroupName, Target } from "./Category.ts"
import { ConfigurationRepo } from "./ConfigurationRepo.ts"
import type { Stored, StoredBudget } from "./ConfigurationRepo.ts"
import { events } from "./Events.ts"

export type NewBudget = { readonly name: BudgetName; readonly currency: Currency; readonly firstMonth: Month }

export type NewAccount = { readonly name: AccountName; readonly kind: AccountKind; readonly onBudget: boolean }

const entryOf = (category: Stored["categories"][number]): CategoryEntry => ({
  id: category.id,
  name: category.name,
  hidden: category.hidden
})

const accountOf = (account: Stored["accounts"][number]): Account => ({
  id: account.id,
  name: account.name,
  kind: account.kind,
  onBudget: account.onBudget,
  closed: account.closed,
  note: account.note
})

const groupsOf = (stored: Stored): ReadonlyArray<CategoryGroup> =>
  stored.groups.map((group) => ({
    id: group.id,
    name: group.name,
    hidden: group.hidden,
    categories: stored.categories
      .filter((category) => category.groupId === group.id)
      .map((category) => ({
        id: category.id,
        name: category.name,
        hidden: category.hidden,
        note: category.note,
        target: category.target,
        ...(category.snoozed === null ? {} : { snoozed: category.snoozed })
      }))
  }))

const setupOf = (budget: StoredBudget, stored: Stored): BudgetSetup => ({
  ...budget,
  accounts: stored.accounts.map(accountOf),
  groups: stored.groups.map((group) => ({
    id: group.id,
    name: group.name,
    hidden: group.hidden,
    categories: stored.categories.filter((category) => category.groupId === group.id).map(entryOf)
  }))
})

export class Configuration extends Context.Service<
  Configuration,
  {
    setup(userId: UserId): Effect.Effect<BudgetSetup, NoBudget>
    groups(userId: UserId): Effect.Effect<ReadonlyArray<CategoryGroup>>
    createBudget(userId: UserId, budget: NewBudget): Effect.Effect<BudgetSetup, BudgetExists>
    startFrom(
      userId: UserId,
      budget: NewBudget,
      groups: ReadonlyArray<GroupEntry>
    ): Effect.Effect<BudgetSetup, BudgetExists>
    renameBudget(userId: UserId, name: BudgetName): Effect.Effect<void, NoBudget>
    setEnteredCleared(userId: UserId, cleared: boolean): Effect.Effect<void, NoBudget>
    openAccount(userId: UserId, account: NewAccount): Effect.Effect<Account, NoBudget>
    addGroup(userId: UserId, name: GroupName): Effect.Effect<GroupEntry, NoBudget>
    addCategory(
      userId: UserId,
      groupId: CategoryGroupId,
      name: CategoryName
    ): Effect.Effect<CategoryEntry, NoBudget | GroupNotFound>
    addInGroupNamed(userId: UserId, group: GroupName, name: CategoryName): Effect.Effect<CategoryEntry, NoBudget>
    renameCategory(
      userId: UserId,
      categoryId: CategoryId,
      name: CategoryName
    ): Effect.Effect<CategoryEntry, CategoryNotFound>
    setCategoryHidden(
      userId: UserId,
      categoryId: CategoryId,
      hidden: boolean
    ): Effect.Effect<CategoryEntry, CategoryNotFound>
    setTarget(userId: UserId, categoryId: CategoryId, target: Target | null): Effect.Effect<void, CategoryNotFound>
    snoozeTarget(userId: UserId, categoryId: CategoryId, month: Month | null): Effect.Effect<void, CategoryNotFound>
    requireCategory(userId: UserId, categoryId: CategoryId): Effect.Effect<CategoryEntry, CategoryNotFound>
    requireMonth(userId: UserId, month: Month): Effect.Effect<StoredBudget, NoBudget | BeforeBudget>
    requireOpenAccount(userId: UserId, accountId: AccountId): Effect.Effect<Account, AccountNotFound | AccountClosed>
    setAccountClosed(userId: UserId, accountId: AccountId, closed: boolean): Effect.Effect<Account, AccountNotFound>
  }
>()("budget/domains/configuration/Configuration") {
  static readonly layerNoDeps: Layer.Layer<Configuration, never, ConfigurationRepo | SecureRandom.SecureRandom> =
    Layer.effect(
      Configuration,
      Effect.gen(function* () {
        const repo = yield* ConfigurationRepo
        const context = yield* Effect.context<SecureRandom.SecureRandom>()

        const stored = (userId: UserId) => repo.stored(userId).pipe(Effect.orDie)

        const withBudget = Effect.fnUntraced(function* (userId: UserId) {
          const current = yield* stored(userId)

          return yield* Option.match(current.budget, {
            onNone: () => Effect.fail(new NoBudget()),
            onSome: (budget) => Effect.succeed({ budget, current })
          })
        })

        const setup = Effect.fn("Configuration.setup")(function* (userId: UserId) {
          const { budget, current } = yield* withBudget(userId)

          return setupOf(budget, current)
        })

        const groups = Effect.fn("Configuration.groups")(function* (userId: UserId) {
          const saved = yield* stored(userId)

          return groupsOf(saved)
        })

        const createBudget = Effect.fn("Configuration.createBudget")(function* (userId: UserId, budget: NewBudget) {
          const current = yield* stored(userId)

          if (Option.isSome(current.budget)) return yield* new BudgetExists()
          yield* repo.record(userId, events.budgetCreated(budget)).pipe(Effect.orDie)

          return setupOf({ ...budget, enteredCleared: true }, current)
        })

        const copiedCategory = Effect.fnUntraced(function* (
          groupId: CategoryGroupId,
          category: CategoryEntry,
          index: number
        ) {
          const id = yield* newId(CategoryId)

          return [
            events.categoryAdded({ id, groupId, name: category.name, position: Position.make(index) }),
            ...(category.hidden ? [events.categoryHidden({ id })] : [])
          ]
        })

        const copiedGroup = Effect.fnUntraced(function* (group: GroupEntry, index: number) {
          const id = yield* newId(CategoryGroupId)
          const categories = yield* Effect.forEach(group.categories, (category, at) => copiedCategory(id, category, at))

          return [
            events.groupAdded({ id, name: group.name, position: Position.make(index) }),
            ...(group.hidden ? [events.groupHidden({ id })] : []),
            ...categories.flat()
          ]
        })

        const startFrom = Effect.fn("Configuration.startFrom")(function* (
          userId: UserId,
          budget: NewBudget,
          copiedGroups: ReadonlyArray<GroupEntry>
        ) {
          const current = yield* stored(userId)

          if (Option.isSome(current.budget)) return yield* new BudgetExists()
          const copied = yield* Effect.forEach(copiedGroups, copiedGroup)
          yield* repo.record(userId, events.budgetCreated(budget), ...copied.flat()).pipe(Effect.orDie)

          const saved = yield* stored(userId)

          return setupOf({ ...budget, enteredCleared: true }, saved)
        }, Effect.provideContext(context))

        const renameBudget = Effect.fn("Configuration.renameBudget")(function* (userId: UserId, name: BudgetName) {
          yield* withBudget(userId)
          yield* repo.record(userId, events.budgetRenamed({ name })).pipe(Effect.orDie)
        })

        const setEnteredCleared = Effect.fn("Configuration.setEnteredCleared")(function* (
          userId: UserId,
          cleared: boolean
        ) {
          yield* withBudget(userId)
          yield* repo.record(userId, events.enteredClearedSet({ cleared })).pipe(Effect.orDie)
        })

        const openAccount = Effect.fn("Configuration.openAccount")(function* (userId: UserId, account: NewAccount) {
          const { current } = yield* withBudget(userId)
          const id = yield* newId(AccountId)
          const position = nextPosition(current.accounts.map((entry) => entry.position))
          yield* repo.record(userId, events.accountOpened({ id, ...account, position })).pipe(Effect.orDie)

          return { id, ...account, closed: false, note: "" }
        }, Effect.provideContext(context))

        const addGroup = Effect.fn("Configuration.addGroup")(function* (userId: UserId, name: GroupName) {
          const { current } = yield* withBudget(userId)
          const id = yield* newId(CategoryGroupId)
          const position = nextPosition(current.groups.map((group) => group.position))
          yield* repo.record(userId, events.groupAdded({ id, name, position })).pipe(Effect.orDie)

          return { id, name, hidden: false, categories: [] }
        }, Effect.provideContext(context))

        const addCategory = Effect.fn("Configuration.addCategory")(function* (
          userId: UserId,
          groupId: CategoryGroupId,
          name: CategoryName
        ) {
          const { current } = yield* withBudget(userId)

          if (!current.groups.some((group) => group.id === groupId)) return yield* new GroupNotFound({ groupId })
          const id = yield* newId(CategoryId)

          const position = nextPosition(
            current.categories.filter((category) => category.groupId === groupId).map((category) => category.position)
          )

          yield* repo.record(userId, events.categoryAdded({ id, groupId, name, position })).pipe(Effect.orDie)

          return { id, name, hidden: false }
        }, Effect.provideContext(context))

        const addInGroupNamed = Effect.fn("Configuration.addInGroupNamed")(function* (
          userId: UserId,
          group: GroupName,
          name: CategoryName
        ) {
          const { current } = yield* withBudget(userId)
          const existing = current.groups.find((entry) => entry.name === group)
          const groupId = existing === undefined ? yield* newId(CategoryGroupId) : existing.id
          const id = yield* newId(CategoryId)

          const position = nextPosition(
            current.categories.filter((category) => category.groupId === groupId).map((category) => category.position)
          )

          const first = Position.make(Math.min(0, ...current.groups.map((entry) => entry.position)) - 1)
          yield* repo
            .record(
              userId,
              ...(existing === undefined ? [events.groupAdded({ id: groupId, name: group, position: first })] : []),
              events.categoryAdded({ id, groupId, name, position })
            )
            .pipe(Effect.orDie)

          return { id, name, hidden: false }
        }, Effect.provideContext(context))

        const requireCategory = Effect.fn("Configuration.requireCategory")(function* (
          userId: UserId,
          categoryId: CategoryId
        ) {
          const current = yield* stored(userId)

          return yield* Option.match(
            Array.findFirst(current.categories, (category) => category.id === categoryId),
            {
              onNone: () => Effect.fail(new CategoryNotFound({ categoryId })),
              onSome: (category) => Effect.succeed(entryOf(category))
            }
          )
        })

        const renameCategory = Effect.fn("Configuration.renameCategory")(function* (
          userId: UserId,
          categoryId: CategoryId,
          name: CategoryName
        ) {
          const category = yield* requireCategory(userId, categoryId)
          yield* repo.record(userId, events.categoryRenamed({ id: categoryId, name })).pipe(Effect.orDie)

          return { ...category, name }
        })

        const setCategoryHidden = Effect.fn("Configuration.setCategoryHidden")(function* (
          userId: UserId,
          categoryId: CategoryId,
          hidden: boolean
        ) {
          const category = yield* requireCategory(userId, categoryId)
          const changed = hidden ? events.categoryHidden({ id: categoryId }) : events.categoryShown({ id: categoryId })
          yield* repo.record(userId, changed).pipe(Effect.orDie)

          return { ...category, hidden }
        })

        const setTarget = Effect.fn("Configuration.setTarget")(function* (
          userId: UserId,
          categoryId: CategoryId,
          target: Target | null
        ) {
          yield* requireCategory(userId, categoryId)

          const change =
            target === null ? events.targetRemoved({ id: categoryId }) : events.targetSet({ id: categoryId, target })

          yield* repo.record(userId, change).pipe(Effect.orDie)
        })

        const snoozeTarget = Effect.fn("Configuration.snoozeTarget")(function* (
          userId: UserId,
          categoryId: CategoryId,
          month: Month | null
        ) {
          yield* requireCategory(userId, categoryId)

          const change =
            month === null ? events.targetWoken({ id: categoryId }) : events.targetSnoozed({ id: categoryId, month })

          yield* repo.record(userId, change).pipe(Effect.orDie)
        })

        const requireMonth = Effect.fn("Configuration.requireMonth")(function* (userId: UserId, month: Month) {
          const { budget } = yield* withBudget(userId)

          if (!budgets(budget.firstMonth, month))
            return yield* new BeforeBudget({ month, firstMonth: budget.firstMonth })

          return budget
        })

        const requireOpenAccount = Effect.fn("Configuration.requireOpenAccount")(function* (
          userId: UserId,
          accountId: AccountId
        ) {
          const current = yield* stored(userId)

          const account = yield* Effect.fromOption(
            Array.findFirst(current.accounts, (entry) => entry.id === accountId),
            () => new AccountNotFound({ accountId })
          )

          if (account.closed) return yield* new AccountClosed({ accountId })

          return accountOf(account)
        })

        const setAccountClosed = Effect.fn("Configuration.setAccountClosed")(function* (
          userId: UserId,
          accountId: AccountId,
          closed: boolean
        ) {
          const current = yield* stored(userId)

          const account = yield* Effect.fromOption(
            Array.findFirst(current.accounts, (entry) => entry.id === accountId),
            () => new AccountNotFound({ accountId })
          )

          const changed = closed ? events.accountClosed({ id: accountId }) : events.accountReopened({ id: accountId })
          yield* repo.record(userId, changed).pipe(Effect.orDie)

          return { ...accountOf(account), closed }
        })

        return Configuration.of({
          setup,
          groups,
          createBudget,
          startFrom,
          renameBudget,
          setEnteredCleared,
          openAccount,
          addGroup,
          addCategory,
          addInGroupNamed,
          renameCategory,
          setCategoryHidden,
          setTarget,
          snoozeTarget,
          requireCategory,
          requireMonth,
          requireOpenAccount,
          setAccountClosed
        })
      })
    )

  static readonly layer = this.layerNoDeps.pipe(Layer.provide(ConfigurationRepo.layer))
}
