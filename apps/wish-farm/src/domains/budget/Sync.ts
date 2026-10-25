import type { Day } from "@sth-life/kernel/Day.ts"
import { cents } from "../../kernel/Money.ts"
import type { Cents } from "../../kernel/Money.ts"
import { keyOf, savedSince } from "./Proposal.ts"
import type { BudgetAccount, BudgetSchedule, BudgetSnapshot, Target, WishCategory } from "./Snapshot.ts"

export type Wanted = {
  readonly wishId: string
  readonly name: string
  readonly cost: Cents | null
  readonly date: Day | null
  readonly transferTo: string | null
  readonly since: Day | null
}

export type Payee =
  | { readonly _tag: "Named"; readonly name: string }
  | { readonly _tag: "Transfer"; readonly payeeId: string }

export type Scheduled = {
  readonly accountId: string
  readonly date: Day
  readonly amount: Cents
  readonly categoryId: string
  readonly memo: string
  readonly payee: Payee
}

export type Change =
  | { readonly _tag: "SetTarget"; readonly categoryId: string; readonly name: string; readonly target: Target }
  | { readonly _tag: "Schedule"; readonly name: string; readonly scheduled: Scheduled }
  | { readonly _tag: "Move"; readonly id: string; readonly name: string; readonly scheduled: Scheduled }
  | { readonly _tag: "Unschedule"; readonly id: string; readonly name: string }

export type SyncPlan = { readonly changes: ReadonlyArray<Change>; readonly problems: ReadonlyArray<string> }

const prefix = "Wish Farm: "

export const memoOf = (wishId: string): string => `${prefix}${wishId}`

export const wishIdIn = (memo: string): string | null => (memo.startsWith(prefix) ? memo.slice(prefix.length) : null)

type Current = Pick<BudgetSnapshot, "accounts" | "schedules" | "wishCategories">

const sameTarget = (now: Target | null, want: Target): boolean => {
  if (now === null) return false

  return now.amount === want.amount && now.by === want.by
}

const samePayee = (existing: BudgetSchedule, payee: Payee): boolean =>
  payee._tag === "Named" ? existing.payee === payee.name : existing.payeeId === payee.payeeId

const sameSchedule = (existing: BudgetSchedule, wanted: Scheduled): boolean =>
  [
    existing.next === wanted.date,
    existing.amount === wanted.amount,
    existing.categoryId === wanted.categoryId,
    existing.accountId === wanted.accountId,
    samePayee(existing, wanted.payee)
  ].every(Boolean)

const accountNamed = (accounts: ReadonlyArray<BudgetAccount>, name: string): BudgetAccount | undefined =>
  accounts.find((account) => account.name === name)

type Resolved =
  | { readonly _tag: "Leave"; readonly problems: ReadonlyArray<string> }
  | { readonly _tag: "Want"; readonly scheduled: Scheduled | null }

const payeeFor = (wish: Wanted, accounts: ReadonlyArray<BudgetAccount>): Payee | string => {
  if (wish.transferTo === null) return { _tag: "Named", name: wish.name }
  const payeeId = accountNamed(accounts, wish.transferTo)?.transferPayeeId ?? null

  return payeeId === null
    ? `${wish.name} transfers to ${wish.transferTo}, which isn't an account in YNAB`
    : { _tag: "Transfer", payeeId }
}

const resolve = (
  wish: Wanted,
  category: WishCategory,
  payFrom: BudgetAccount | undefined,
  current: Current
): Resolved => {
  if (wish.date === null || wish.cost === null) return { _tag: "Want", scheduled: null }
  const left = wish.cost - Math.max(0, savedSince(category, wish.since ?? undefined) - category.balance)
  if (left <= 0) return { _tag: "Want", scheduled: null }
  if (payFrom === undefined) return { _tag: "Leave", problems: [] }
  const payee = payeeFor(wish, current.accounts)
  if (typeof payee === "string") return { _tag: "Leave", problems: [payee] }

  return {
    _tag: "Want",
    scheduled: {
      accountId: payFrom.id,
      date: wish.date,
      amount: cents(left),
      categoryId: category.categoryId,
      memo: memoOf(wish.wishId),
      payee
    }
  }
}

const scheduleChanges = (
  wish: Wanted,
  scheduled: Scheduled | null,
  mine: ReadonlyArray<BudgetSchedule>
): ReadonlyArray<Change> => {
  const [kept, ...extra] = mine
  const extras = extra.map((each): Change => ({ _tag: "Unschedule", id: each.id, name: wish.name }))
  if (scheduled === null)
    return [...(kept === undefined ? [] : [{ _tag: "Unschedule" as const, id: kept.id, name: wish.name }]), ...extras]
  if (kept === undefined) return [{ _tag: "Schedule", name: wish.name, scheduled }, ...extras]

  return [
    ...(sameSchedule(kept, scheduled) ? [] : [{ _tag: "Move" as const, id: kept.id, name: wish.name, scheduled }]),
    ...extras
  ]
}

const forWish =
  (current: Current, payFrom: BudgetAccount | undefined) =>
  (wish: Wanted): SyncPlan => {
    const category = current.wishCategories.find(
      (each) => each.group === "farm" && keyOf(each.name) === keyOf(wish.name)
    )
    if (category === undefined) return { changes: [], problems: [] }
    const targets: ReadonlyArray<Change> =
      wish.cost === null || sameTarget(category.target, { amount: wish.cost, by: wish.date })
        ? []
        : [
            {
              _tag: "SetTarget",
              categoryId: category.categoryId,
              name: wish.name,
              target: { amount: wish.cost, by: wish.date }
            }
          ]
    const resolved = resolve(wish, category, payFrom, current)
    const mine = current.schedules.filter((each) => wishIdIn(each.memo) === wish.wishId)

    return resolved._tag === "Leave"
      ? { changes: targets, problems: resolved.problems }
      : { changes: [...targets, ...scheduleChanges(wish, resolved.scheduled, mine)], problems: [] }
  }

export const syncPlan = (wanted: ReadonlyArray<Wanted>, current: Current, payFrom: string): SyncPlan => {
  const account = accountNamed(current.accounts, payFrom)
  const plans = wanted.map(forWish(current, account))
  const known = new Set(wanted.map((wish) => wish.wishId))
  const orphans = (account === undefined ? [] : current.schedules).flatMap((each): ReadonlyArray<Change> => {
    const wishId = wishIdIn(each.memo)

    return wishId === null || known.has(wishId) ? [] : [{ _tag: "Unschedule", id: each.id, name: each.payee }]
  })

  return {
    changes: [...plans.flatMap((plan) => plan.changes), ...orphans],
    problems: [
      ...(account === undefined ? [`There's no account named ${payFrom} in YNAB to pay wishes from`] : []),
      ...plans.flatMap((plan) => plan.problems)
    ]
  }
}
