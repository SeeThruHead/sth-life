import { assert, describe, it } from "@effect/vitest"
import { TreatShare } from "../src/domains/plan/Allocation.ts"
import { Effect, Layer } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Traces } from "@sth-life/framework/Traces.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "@sth-life/framework/account/handlers.ts"
import { logIn, logOut, oidcLogin, signUp } from "@sth-life/framework/account/sessions.ts"
import * as Plan from "../src/features/plan/handlers.ts"
import * as Budget from "../src/features/budget/handlers.ts"
import { refreshEveryone } from "../src/features/budget/scheduled.ts"
import { WishName } from "../src/domains/plan/Wish.ts"
import { ExpenseName } from "../src/domains/plan/Expense.ts"
import { DayOfMonth, IncomeName } from "../src/domains/plan/Income.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../src/kernel/Money.ts"
import { asActor, atNow, credentials, goodBudgetToken, TestServices } from "./support.ts"

const Traced = TestServices.pipe(Layer.provideMerge(Traces.layer))

const traceOf = Effect.fnUntraced(function* <A, E, R>(flow: Effect.Effect<A, E, R>) {
  const traces = yield* Traces
  yield* traces.clear
  yield* flow

  return yield* traces.paths
})

const under = (root: string, steps: ReadonlyArray<string>) => [root, ...steps.map((step) => `${root} > ${step}`)]

const provisioning = [
  "Identity.provisionUser",
  "Identity.provisionUser > IdentityRepo.findUserBySubject",
  "Identity.provisionUser > IdentityRepo.findUserBySubject > sqlite",
  "Identity.provisionUser > IdentityRepo.insertUser",
  "Identity.provisionUser > IdentityRepo.insertUser > sqlite"
]

const sessionIssued = [
  "Identity.issueSession",
  "Identity.issueSession > IdentityRepo.insertSession",
  "Identity.issueSession > IdentityRepo.insertSession > sqlite"
]

const findingToday = [
  "Identity.today",
  "Identity.today > Identity.dayClock",
  "Identity.today > Identity.dayClock > IdentityRepo.findUser",
  "Identity.today > Identity.dayClock > IdentityRepo.findUser > sqlite"
]

const readingPlan = (prefix: string) => [
  `${prefix}Plan.saved`,
  `${prefix}Plan.saved > PlanRepo.saved`,
  ...Array.from({ length: 9 }, () => `${prefix}Plan.saved > PlanRepo.saved > LiveStore.query`)
]

const inTransaction = (steps: ReadonlyArray<string>) => under("sql.transaction", ["BEGIN", ...steps, "COMMIT"])

const queueing = ["Outbox.enqueue", "Outbox.enqueue > OutboxRepo.insert", "Outbox.enqueue > OutboxRepo.insert > sqlite"]

const signedUp = Effect.gen(function* () {
  const identity = yield* Identity
  yield* signUp(credentials)

  return asActor({ userId: yield* identity.logIn(credentials) })
})

describe("traces", () => {
  it.effect("signing up checks the username, provisions the person, stores the password and opens a session", () =>
    Effect.gen(function* () {
      yield* atNow
      const traces = yield* Traces

      const trace = yield* traceOf(signUp(credentials))
      assert.deepStrictEqual(
        trace,
        under(
          "Account.signUp",
          inTransaction([
            "Identity.signUp",
            "Identity.signUp > IdentityRepo.findPassword",
            "Identity.signUp > IdentityRepo.findPassword > sqlite",
            ...provisioning.map((step) => `Identity.signUp > ${step}`),
            "Identity.signUp > Passwords.hash",
            "Identity.signUp > IdentityRepo.insertPassword",
            "Identity.signUp > IdentityRepo.insertPassword > sqlite",
            ...sessionIssued
          ])
        )
      )
      const attributes = yield* traces.attributesOf("Identity.signUp")
      assert.deepInclude(attributes, { "identity.username": "shane" })
    }).pipe(Effect.provide(Traced))
  )

  it.effect("logging in looks the password up, verifies it and opens a session", () =>
    Effect.gen(function* () {
      yield* atNow
      const traces = yield* Traces
      yield* signUp(credentials)

      const trace = yield* traceOf(logIn(credentials))
      assert.deepStrictEqual(
        trace,
        under(
          "Account.logIn",
          inTransaction([
            "Identity.logIn",
            "Identity.logIn > IdentityRepo.findPassword",
            "Identity.logIn > IdentityRepo.findPassword > sqlite",
            "Identity.logIn > Passwords.verify",
            ...sessionIssued
          ])
        )
      )
      const attributes = yield* traces.attributesOf("Identity.logIn")
      assert.deepInclude(attributes, { "identity.username": "shane" })
    }).pipe(Effect.provide(Traced))
  )

  it.effect("logging out ends the session", () =>
    Effect.gen(function* () {
      yield* atNow
      const session = yield* signUp(credentials)

      const trace = yield* traceOf(logOut(session))
      assert.deepStrictEqual(
        trace,
        under(
          "Account.logOut",
          inTransaction([
            "Identity.endSession",
            "Identity.endSession > IdentityRepo.endSession",
            "Identity.endSession > IdentityRepo.endSession > sqlite"
          ])
        )
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("signing in with Pocket ID provisions the person and opens a session, with no password involved", () =>
    Effect.gen(function* () {
      yield* atNow

      const trace = yield* traceOf(
        oidcLogin({ subject: Subject.make("pocket-id|x"), displayName: DisplayName.make("X") })
      )

      assert.deepStrictEqual(trace, under("Account.oidcLogin", inTransaction([...provisioning, ...sessionIssued])))
    }).pipe(Effect.provide(Traced))
  )

  it.effect("a session cookie and an agent token are each resolved with one lookup", () =>
    Effect.gen(function* () {
      yield* atNow
      const resolver = yield* ActorResolver

      const sessionTrace = yield* traceOf(resolver.fromSession("cookie"))
      assert.deepStrictEqual(
        sessionTrace,
        under("ActorResolver.fromSession", [
          "IdentityRepo.findUserIdBySession",
          "IdentityRepo.findUserIdBySession > sqlite"
        ])
      )
      const tokenTrace = yield* traceOf(resolver.fromApiToken("token"))
      assert.deepStrictEqual(
        tokenTrace,
        under("ActorResolver.fromApiToken", [
          "IdentityRepo.findUserIdByApiToken",
          "IdentityRepo.findUserIdByApiToken > sqlite"
        ])
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("every account action is one span named after it, around one transaction", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp

      const created = yield* traceOf(createApiToken.run({ name: ApiTokenName.make("Codex") }).pipe(run))
      assert.deepStrictEqual(
        created,
        under(
          "CreateApiToken",
          inTransaction([
            "Identity.issueApiToken",
            "Identity.issueApiToken > IdentityRepo.insertApiToken",
            "Identity.issueApiToken > IdentityRepo.insertApiToken > sqlite"
          ])
        )
      )

      const profileTrace = yield* traceOf(getProfile.run({ withTokens: true }).pipe(run))
      assert.deepStrictEqual(
        profileTrace,
        under(
          "GetProfile",
          inTransaction([
            "Identity.profile",
            "Identity.profile > IdentityRepo.findUser",
            "Identity.profile > IdentityRepo.findUser > sqlite",
            "Identity.profile > IdentityRepo.findUsername",
            "Identity.profile > IdentityRepo.findUsername > sqlite",
            "Identity.listApiTokens",
            "Identity.listApiTokens > IdentityRepo.listApiTokens",
            "Identity.listApiTokens > IdentityRepo.listApiTokens > sqlite"
          ])
        )
      )

      const preferencesTrace = yield* traceOf(updatePreferences.run({}).pipe(run))
      assert.deepStrictEqual(
        preferencesTrace,
        under(
          "UpdatePreferences",
          inTransaction([
            "Identity.updatePreferences",
            "Identity.updatePreferences > IdentityRepo.findUser",
            "Identity.updatePreferences > IdentityRepo.findUser > sqlite",
            "Identity.updatePreferences > IdentityRepo.savePreferences",
            "Identity.updatePreferences > IdentityRepo.savePreferences > sqlite"
          ])
        )
      )

      const tokens = yield* getProfile.run({ withTokens: true }).pipe(run)
      const tokenId = tokens.tokens[0]?.id

      if (tokenId === undefined) return yield* Effect.die("the token was not created")
      const revokeTrace = yield* traceOf(revokeApiToken.run({ tokenId }).pipe(run))
      assert.deepStrictEqual(
        revokeTrace,
        under(
          "RevokeApiToken",
          inTransaction([
            "Identity.revokeApiToken",
            "Identity.revokeApiToken > IdentityRepo.revokeApiToken",
            "Identity.revokeApiToken > IdentityRepo.revokeApiToken > sqlite"
          ])
        )
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("a plan action finds today, reads the plan once, and commits its change after the transaction", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp

      const addWishTrace = yield* traceOf(
        Plan.addWish.run({ name: WishName.make("Tablet"), cost: { _tag: "Fixed", amount: dollars(1700) } }).pipe(run)
      )

      assert.deepStrictEqual(addWishTrace, [
        ...under(
          "AddWish",
          inTransaction([
            ...findingToday,
            "Plan.addWish",
            ...readingPlan("Plan.addWish > "),
            "Plan.addWish > PlanRepo.saveWish"
          ])
        ),
        "AddWish > LiveStore.commit",
        "AddWish > LiveStore.reachedLeader"
      ])

      const addIncomeTrace = yield* traceOf(
        Plan.addIncome
          .run({
            name: IncomeName.make("Gig"),
            cadence: { _tag: "Monthly", day: DayOfMonth.make(9) },
            amount: dollars(192.34)
          })
          .pipe(run)
      )

      assert.deepStrictEqual(addIncomeTrace, [
        ...under(
          "AddIncome",
          inTransaction([...findingToday, "Plan.addIncome", "Plan.addIncome > PlanRepo.saveIncome"])
        ),
        "AddIncome > LiveStore.commit",
        "AddIncome > LiveStore.reachedLeader"
      ])

      const gym = yield* Plan.addExpense
        .run({
          name: ExpenseName.make("Gym"),
          kind: "bill",
          cadence: { _tag: "Monthly", day: DayOfMonth.make(15) },
          amount: dollars(329)
        })
        .pipe(run)

      const changeExpenseTrace = yield* traceOf(
        Plan.changeExpense
          .run({
            expenseId: gym.id,
            name: ExpenseName.make("Gym"),
            kind: "bill",
            cadence: { _tag: "Biweekly", from: Day.make("2026-10-30") }
          })
          .pipe(run)
      )

      assert.deepStrictEqual(changeExpenseTrace, [
        ...under(
          "ChangeExpense",
          inTransaction([
            ...findingToday,
            "Plan.changeExpense",
            ...readingPlan("Plan.changeExpense > "),
            "Plan.changeExpense > PlanRepo.saveExpense"
          ])
        ),
        "ChangeExpense > LiveStore.commit",
        "ChangeExpense > LiveStore.reachedLeader"
      ])

      const allocationTrace = yield* traceOf(
        Plan.setAllocation.run({ treatShare: TreatShare.make(70), borrowLimit: dollars(300) }).pipe(run)
      )

      assert.deepStrictEqual(allocationTrace, [
        ...under(
          "SetAllocation",
          inTransaction([...findingToday, "Plan.setAllocation", "Plan.setAllocation > PlanRepo.setAllocation"])
        ),
        "SetAllocation > LiveStore.commit",
        "SetAllocation > LiveStore.reachedLeader"
      ])
      const tablet = (yield* Plan.getPlan.run({}).pipe(run)).wishes[0]

      if (tablet === undefined) return yield* Effect.die("no wish")
      const pickTrace = yield* traceOf(Plan.pickPurchase.run({ lineId: "t-1", wishId: tablet.id }).pipe(run))
      assert.deepStrictEqual(pickTrace, [
        ...under(
          "PickPurchase",
          inTransaction([
            ...findingToday,
            "Plan.pickPurchase",
            ...readingPlan("Plan.pickPurchase > "),
            "Plan.pickPurchase > PlanRepo.pickPurchase"
          ])
        ),
        "PickPurchase > LiveStore.commit",
        "PickPurchase > LiveStore.reachedLeader"
      ])
      const forecastTrace = yield* traceOf(Plan.getForecast.run({ months: 1 }).pipe(run))
      assert.deepStrictEqual(forecastTrace, under("GetForecast", inTransaction([...findingToday, ...readingPlan("")])))
    }).pipe(Effect.provide(Traced))
  )

  it.effect(
    "refreshing from the budget reads the plan for where to count from and the budget once, then syncs the plan in one transaction",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const run = yield* signedUp
        yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)

        const trace = yield* traceOf(Budget.refreshFromBudget.run({}).pipe(run))
        assert.deepStrictEqual(trace, under("RefreshFromBudget", refreshing()))
      }).pipe(Effect.provide(Traced))
  )

  it.effect("listing the budget's categories reads the budget once, outside the transaction", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)

      const trace = yield* traceOf(Budget.getBudgetCategories.run({}).pipe(run))
      assert.deepStrictEqual(
        trace,
        under("GetBudgetCategories", [
          "Budget.snapshot",
          "Budget.snapshot > BudgetRepo.connection",
          "Budget.snapshot > BudgetRepo.connection > sqlite",
          "Budget.snapshot > ActorResolver.subjectOf",
          "Budget.snapshot > ActorResolver.subjectOf > IdentityRepo.findUser",
          "Budget.snapshot > ActorResolver.subjectOf > IdentityRepo.findUser > sqlite",
          ...inTransaction([])
        ])
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("choosing how YNAB is kept in step saves it and queues one job; asking for it now queues one job", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)

      const syncTrace = yield* traceOf(Budget.setBudgetSync.run({ keepInStep: true }).pipe(run))
      assert.deepStrictEqual(
        syncTrace,
        under(
          "SetBudgetSync",
          inTransaction([
            "Budget.setSync",
            "Budget.setSync > BudgetRepo.setSync",
            "Budget.setSync > BudgetRepo.setSync > sqlite",
            ...queueing,
            "Budget.connection",
            "Budget.connection > BudgetRepo.connection",
            "Budget.connection > BudgetRepo.connection > sqlite"
          ])
        )
      )
      const keepInStepTrace = yield* traceOf(Budget.keepBudgetInStep.run({}).pipe(run))
      assert.deepStrictEqual(keepInStepTrace, under("KeepBudgetInStep", inTransaction(queueing)))
    }).pipe(Effect.provide(Traced))
  )

  it.effect("the scheduled refresh finds who has a budget connected, then refreshes each of them as that person", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Budget.connectBudget.run({ token: goodBudgetToken }).pipe(run)

      const trace = yield* traceOf(refreshEveryone)
      assert.deepStrictEqual(
        trace,
        under("ScheduledBudgetRefresh", [
          "Budget.connectedUsers",
          "Budget.connectedUsers > BudgetRepo.connectedUsers",
          "Budget.connectedUsers > BudgetRepo.connectedUsers > sqlite",
          ...under("RefreshFromBudget", refreshing())
        ])
      )
    }).pipe(Effect.provide(Traced))
  )
})

function refreshing(): ReadonlyArray<string> {
  return [
    ...findingToday,
    ...readingPlan(""),
    "Budget.snapshot",
    "Budget.snapshot > BudgetRepo.connection",
    "Budget.snapshot > BudgetRepo.connection > sqlite",
    "Budget.snapshot > ActorResolver.subjectOf",
    "Budget.snapshot > ActorResolver.subjectOf > IdentityRepo.findUser",
    "Budget.snapshot > ActorResolver.subjectOf > IdentityRepo.findUser > sqlite",
    ...inTransaction([
      ...findingToday,
      "Plan.syncFromBudget",
      ...readingPlan("Plan.syncFromBudget > "),
      "Plan.syncFromBudget > PlanRepo.saveIncome",
      "Plan.syncFromBudget > PlanRepo.saveExpense",
      "Plan.syncFromBudget > PlanRepo.saveExpense",
      "Plan.syncFromBudget > PlanRepo.countCash",
      "Budget.connection",
      "Budget.connection > BudgetRepo.connection",
      "Budget.connection > BudgetRepo.connection > sqlite",
      ...readingPlan("")
    ]),
    ...Array.from({ length: 4 }, () => "LiveStore.commit"),
    "LiveStore.reachedLeader"
  ]
}
