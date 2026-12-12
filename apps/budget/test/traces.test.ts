import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { ActorResolver } from "@sth-life/framework/Authentication.ts"
import { Traces } from "@sth-life/framework/Traces.ts"
import { DisplayName, Subject } from "@sth-life/framework/identity/Account.ts"
import { ApiTokenName } from "@sth-life/framework/identity/ApiToken.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { createApiToken, getProfile, revokeApiToken, updatePreferences } from "@sth-life/framework/account/handlers.ts"
import { logIn, logOut, oidcLogin, signUp } from "@sth-life/framework/account/sessions.ts"
import { asActor, atNow, credentials, TestServices } from "./support.ts"
import { BudgetName } from "../src/domains/configuration/Budget.ts"
import { CategoryName, GroupName } from "../src/domains/configuration/Category.ts"
import { MovedAmount } from "../src/domains/transactions/Assigning.ts"
import { TransferAmount } from "../src/domains/transactions/Ledger.ts"
import { Every } from "../src/domains/transactions/Schedule.ts"
import { ScheduledTransactionId } from "../src/kernel/Ids.ts"
import { dollars } from "../src/kernel/Money.ts"
import { Month } from "../src/kernel/Month.ts"
import * as Budgets from "../src/features/budgets/handlers.ts"
import * as Configuration from "../src/features/configuration/handlers.ts"
import * as Money from "../src/features/money/handlers.ts"
import * as TransactionActions from "../src/features/transactions/handlers.ts"
import { AccountName } from "../src/domains/configuration/Account.ts"
import { Payee } from "../src/domains/transactions/Transaction.ts"
import { Domain } from "../src/domains/transactions/QuickEntry.ts"
import { Day } from "@sth-life/kernel/Day.ts"

const Traced = TestServices.pipe(Layer.provideMerge(Traces.layer))

const traceOf = Effect.fnUntraced(function* <A, E, R>(flow: Effect.Effect<A, E, R>) {
  const traces = yield* Traces
  yield* traces.clear
  yield* flow

  return yield* traces.paths
})

const sql = (step: string) => [step, `${step} > sqlite`]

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

const inTransaction = (steps: ReadonlyArray<string>) => under("sql.transaction", ["BEGIN", ...steps, "COMMIT"])

const storedRead = [
  "ConfigurationRepo.stored",
  ...Array.from({ length: 4 }, () => "ConfigurationRepo.stored > LiveStore.query")
]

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

  it.effect("adding a category reads the budget's setup and records the category on the person's store", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const trace = yield* traceOf(
        Configuration.addCategory.run({ groupId: bills.id, name: CategoryName.make("Rent") }).pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "AddCategory",
          inTransaction(under("Configuration.addCategory", [...storedRead, "ConfigurationRepo.record"]))
        ),
        "AddCategory > LiveStore.commit",
        "AddCategory > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("hiding a category checks it exists and records it hidden on the person's store", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const rent = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Rent") })
        .pipe(run)

      const trace = yield* traceOf(Configuration.setCategoryHidden.run({ categoryId: rent.id, hidden: true }).pipe(run))
      assert.deepStrictEqual(trace, [
        ...under(
          "SetCategoryHidden",
          inTransaction(
            under("Configuration.setCategoryHidden", [
              ...under("Configuration.requireCategory", storedRead),
              "ConfigurationRepo.record"
            ])
          )
        ),
        "SetCategoryHidden > LiveStore.commit",
        "SetCategoryHidden > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("choosing the default for entered transactions reads the budget and records the choice", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const trace = yield* traceOf(Configuration.setEnteredCleared.run({ cleared: false }).pipe(run))
      assert.deepStrictEqual(trace, [
        ...under(
          "SetEnteredCleared",
          inTransaction(under("Configuration.setEnteredCleared", [...storedRead, "ConfigurationRepo.record"]))
        ),
        "SetEnteredCleared > LiveStore.commit",
        "SetEnteredCleared > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("setting or snoozing a target checks the category exists and records it on the person's store", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const rent = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Rent") })
        .pipe(run)

      const target = { _tag: "Monthly", amount: dollars(1200), dueDay: 1, next: "set_aside" } as const

      const targetTrace = yield* traceOf(Configuration.setTarget.run({ categoryId: rent.id, target }).pipe(run))
      assert.deepStrictEqual(targetTrace, [
        ...under(
          "SetTarget",
          inTransaction(
            under("Configuration.setTarget", [
              ...under("Configuration.requireCategory", storedRead),
              "ConfigurationRepo.record"
            ])
          )
        ),
        "SetTarget > LiveStore.commit",
        "SetTarget > LiveStore.reachedLeader"
      ])

      const snoozeTrace = yield* traceOf(
        Configuration.snoozeTarget.run({ categoryId: rent.id, month: Month.make("2026-10") }).pipe(run)
      )

      assert.deepStrictEqual(snoozeTrace, [
        ...under(
          "SnoozeTarget",
          inTransaction(
            under("Configuration.snoozeTarget", [
              ...under("Configuration.requireCategory", storedRead),
              "ConfigurationRepo.record"
            ])
          )
        ),
        "SnoozeTarget > LiveStore.commit",
        "SnoozeTarget > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("moving money checks both categories and records the move", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const rent = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Rent") })
        .pipe(run)

      const hydro = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Hydro") })
        .pipe(run)

      const trace = yield* traceOf(
        Money.moveMoney
          .run({
            month: Month.make("2026-10"),
            from: { _tag: "Category", categoryId: rent.id },
            to: { _tag: "Category", categoryId: hydro.id },
            amount: MovedAmount.make(dollars(50))
          })
          .pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "MoveMoney",
          inTransaction([
            ...under("Configuration.requireMonth", storedRead),
            ...under("Configuration.requireCategory", storedRead),
            ...under("Configuration.requireCategory", storedRead),
            ...under("Transactions.move", ["TransactionsRepo.record"])
          ])
        ),
        "MoveMoney > LiveStore.commit",
        "MoveMoney > LiveStore.reachedLeader"
      ])

      const across = yield* traceOf(
        Money.moveMoney
          .run({
            month: Month.make("2026-10"),
            fromMonth: Month.make("2026-11"),
            from: { _tag: "Category", categoryId: rent.id },
            to: { _tag: "Category", categoryId: hydro.id },
            amount: MovedAmount.make(dollars(50))
          })
          .pipe(run)
      )

      assert.deepStrictEqual(
        across.filter((span) => !span.includes("LiveStore.query") && !span.includes("ConfigurationRepo.stored")),
        [
          ...under(
            "MoveMoney",
            inTransaction([
              "Configuration.requireMonth",
              "Configuration.requireCategory",
              "Configuration.requireCategory",
              "Configuration.requireMonth",
              ...under("Transactions.moveAcross", [
                ...under("Transactions.month", [
                  "TransactionsRepo.rollup",
                  "TransactionsRepo.rollup",
                  "TransactionsRepo.spending",
                  "TransactionsRepo.readyAfter"
                ]),
                ...under("Transactions.month", [
                  "TransactionsRepo.rollup",
                  "TransactionsRepo.rollup",
                  "TransactionsRepo.spending",
                  "TransactionsRepo.readyAfter"
                ]),
                "TransactionsRepo.record"
              ])
            ])
          ),
          "MoveMoney > LiveStore.commit",
          "MoveMoney > LiveStore.reachedLeader"
        ]
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("recording a transaction checks the month, account, categories and payee, then records it", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const chequing = yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
        .pipe(run)

      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const rent = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Rent") })
        .pipe(run)

      const landlord = yield* TransactionActions.addPayee.run({ name: Payee.make("Landlord") }).pipe(run)

      const trace = yield* traceOf(
        TransactionActions.recordTransaction
          .run({
            accountId: chequing.id,
            date: Day.make("2026-10-01"),
            amount: dollars(-1800),
            placement: { _tag: "Category", categoryId: rent.id },
            payeeId: landlord.id
          })
          .pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "RecordTransaction",
          inTransaction([
            ...under("Configuration.requireMonth", storedRead),
            ...under("Configuration.requireOpenAccount", storedRead),
            ...under("Configuration.requireCategory", storedRead),
            ...under("Transactions.record", [
              ...under("Transactions.payees", ["TransactionsRepo.payees", "TransactionsRepo.payees > LiveStore.query"]),
              "TransactionsRepo.record"
            ])
          ])
        ),
        "RecordTransaction > LiveStore.commit",
        "RecordTransaction > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect(
    "scheduling checks the month, account and categories, then saves the schedule; entering reads the schedules and records the next one",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const run = yield* signedUp
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

        const chequing = yield* Configuration.openAccount
          .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
          .pipe(run)

        const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

        const rent = yield* Configuration.addCategory
          .run({ groupId: bills.id, name: CategoryName.make("Rent") })
          .pipe(run)

        const scheduling = TransactionActions.scheduleTransaction.run({
          accountId: chequing.id,
          start: Day.make("2026-11-01"),
          amount: dollars(-1800),
          placement: { _tag: "Category", categoryId: rent.id },
          repeat: { _tag: "Months", every: Every.make(1) }
        })

        const scheduled = yield* traceOf(scheduling.pipe(run))
        const saved = yield* TransactionActions.listScheduled.run({}).pipe(run)
        const scheduleId = saved[0]?.id ?? ScheduledTransactionId.make("01900000-0000-7000-8000-f00000000009")
        const entered = yield* traceOf(TransactionActions.enterScheduled.run({ scheduleId }).pipe(run))

        assert.deepStrictEqual(scheduled, [
          ...under(
            "ScheduleTransaction",
            inTransaction([
              ...under("Configuration.requireMonth", storedRead),
              ...under("Configuration.requireOpenAccount", storedRead),
              ...under("Configuration.requireCategory", storedRead),
              ...under("Identity.today", [
                ...under("Identity.dayClock", ["IdentityRepo.findUser", "IdentityRepo.findUser > sqlite"])
              ]),
              ...under("Transactions.schedule", ["TransactionsRepo.record"])
            ])
          ),
          "ScheduleTransaction > LiveStore.commit",
          "ScheduleTransaction > LiveStore.reachedLeader"
        ])
        assert.deepStrictEqual(entered, [
          ...under(
            "EnterScheduled",
            inTransaction([
              ...under("Identity.today", [
                ...under("Identity.dayClock", ["IdentityRepo.findUser", "IdentityRepo.findUser > sqlite"])
              ]),
              ...under("Transactions.enterNext", [
                "TransactionsRepo.schedules",
                "TransactionsRepo.schedules > LiveStore.query",
                "TransactionsRepo.record"
              ])
            ])
          ),
          "EnterScheduled > LiveStore.commit",
          "EnterScheduled > LiveStore.reachedLeader"
        ])
      }).pipe(Effect.provide(Traced))
  )

  it.effect("reading a month checks the month, then reads the categories and the month's amounts", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const trace = yield* traceOf(Money.getMonth.run({}).pipe(run))

      const rollup = [
        "TransactionsRepo.rollup",
        "TransactionsRepo.rollup > LiveStore.query",
        "TransactionsRepo.rollup > LiveStore.query"
      ]

      assert.deepStrictEqual(
        trace,
        under(
          "GetMonth",
          inTransaction([
            ...under("Identity.today", [
              ...under("Identity.dayClock", ["IdentityRepo.findUser", "IdentityRepo.findUser > sqlite"])
            ]),
            ...under("Configuration.requireMonth", storedRead),
            ...under("Configuration.groups", storedRead),
            ...under("Transactions.month", [
              ...rollup,
              ...rollup,
              "TransactionsRepo.spending",
              "TransactionsRepo.spending > LiveStore.query",
              "TransactionsRepo.readyAfter",
              "TransactionsRepo.readyAfter > LiveStore.query"
            ])
          ])
        )
      )
    }).pipe(Effect.provide(Traced))
  )

  it.effect("auto-assigning checks the month, reads the categories and the month, then applies the assignments", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
      const bills = yield* Configuration.addGroup.run({ name: GroupName.make("Bills") }).pipe(run)

      const rent = yield* Configuration.addCategory
        .run({ groupId: bills.id, name: CategoryName.make("Rent") })
        .pipe(run)

      const october = Month.make("2026-10")
      yield* Money.assignMoney.run({ categoryId: rent.id, month: october, amount: dollars(100) }).pipe(run)

      const rollup = [
        "TransactionsRepo.rollup",
        "TransactionsRepo.rollup > LiveStore.query",
        "TransactionsRepo.rollup > LiveStore.query"
      ]

      const trace = yield* traceOf(
        TransactionActions.autoAssign.run({ month: october, kind: "resetAssigned", categoryIds: [] }).pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "AutoAssign",
          inTransaction([
            ...under("Configuration.requireMonth", storedRead),
            ...under("Configuration.groups", storedRead),
            ...under("Transactions.month", [
              ...rollup,
              ...rollup,
              "TransactionsRepo.spending",
              "TransactionsRepo.spending > LiveStore.query",
              "TransactionsRepo.readyAfter",
              "TransactionsRepo.readyAfter > LiveStore.query"
            ]),
            ...under("Transactions.applyAssignments", ["TransactionsRepo.record"])
          ])
        ),
        "AutoAssign > LiveStore.commit",
        "AutoAssign > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("closing checks the account and its balance, then records it; reopening records it", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const savings = yield* Configuration.openAccount
        .run({ name: AccountName.make("Savings"), kind: "savings", onBudget: true })
        .pipe(run)

      const closeTrace = yield* traceOf(Configuration.closeAccount.run({ accountId: savings.id }).pipe(run))
      assert.deepStrictEqual(closeTrace, [
        ...under(
          "CloseAccount",
          inTransaction([
            ...under("Configuration.requireOpenAccount", storedRead),
            ...under("Transactions.working", [
              ...under("Transactions.register", [
                "TransactionsRepo.register",
                "TransactionsRepo.register > LiveStore.query"
              ])
            ]),
            ...under("Configuration.setAccountClosed", [...storedRead, "ConfigurationRepo.record"])
          ])
        ),
        "CloseAccount > LiveStore.commit",
        "CloseAccount > LiveStore.reachedLeader"
      ])
      const reopenTrace = yield* traceOf(Configuration.reopenAccount.run({ accountId: savings.id }).pipe(run))
      assert.deepStrictEqual(reopenTrace, [
        ...under(
          "ReopenAccount",
          inTransaction([...under("Configuration.setAccountClosed", [...storedRead, "ConfigurationRepo.record"])])
        ),
        "ReopenAccount > LiveStore.commit",
        "ReopenAccount > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("reconciling checks the account, reads the person's day and the account's entries, then records it", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const chequing = yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
        .pipe(run)

      const trace = yield* traceOf(
        TransactionActions.reconcileAccount.run({ accountId: chequing.id, balance: dollars(0) }).pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "ReconcileAccount",
          inTransaction([
            ...under("Configuration.requireOpenAccount", storedRead),
            ...under("Identity.today", [
              ...under("Identity.dayClock", ["IdentityRepo.findUser", "IdentityRepo.findUser > sqlite"])
            ]),
            ...under("Transactions.reconcile", [
              ...under("Transactions.list", ["TransactionsRepo.entries", "TransactionsRepo.entries > LiveStore.query"]),
              "TransactionsRepo.record"
            ])
          ])
        ),
        "ReconcileAccount > LiveStore.commit",
        "ReconcileAccount > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect(
    "pinning a payee finds it, reads the pins and records the pin; fetching icons queues one job per site",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const run = yield* signedUp
        yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)
        const loblaws = yield* TransactionActions.addPayee.run({ name: Payee.make("Loblaws") }).pipe(run)

        const pinTrace = yield* traceOf(TransactionActions.pinPayee.run({ payeeId: loblaws.id }).pipe(run))
        assert.deepStrictEqual(pinTrace, [
          ...under(
            "PinPayee",
            inTransaction(
              under("Transactions.pinPayee", [
                ...under("Transactions.payees", under("TransactionsRepo.payees", ["LiveStore.query"])),
                ...under("Transactions.quickPayees", under("TransactionsRepo.quickPayees", ["LiveStore.query"])),
                "TransactionsRepo.record"
              ])
            )
          ),
          "PinPayee > LiveStore.commit",
          "PinPayee > LiveStore.reachedLeader"
        ])

        const iconsTrace = yield* traceOf(
          TransactionActions.fetchSiteIcons.run({ domains: [Domain.make("loblaws.ca")] }).pipe(run)
        )

        assert.deepStrictEqual(
          iconsTrace,
          under(
            "FetchSiteIcons",
            inTransaction([
              ...under("Transactions.siteIcons", under("TransactionsRepo.siteIcons", ["LiveStore.query"])),
              ...under("Outbox.enqueue", under("OutboxRepo.insert", ["sqlite"]))
            ])
          )
        )
      }).pipe(Effect.provide(Traced))
  )

  it.effect("opening a credit card adds its payment category and links the card to it", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const trace = yield* traceOf(
        Configuration.openAccount.run({ name: AccountName.make("Visa"), kind: "credit_card", onBudget: true }).pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "OpenAccount",
          inTransaction([
            ...under("Configuration.openAccount", [...storedRead, "ConfigurationRepo.record"]),
            ...under("Configuration.addInGroupNamed", [...storedRead, "ConfigurationRepo.record"]),
            ...under("Transactions.openCard", ["TransactionsRepo.record"])
          ])
        ),
        "OpenAccount > LiveStore.commit",
        "OpenAccount > LiveStore.commit",
        "OpenAccount > LiveStore.commit",
        "OpenAccount > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect("a transfer checks the month and both accounts, then records the linked pair", () =>
    Effect.gen(function* () {
      yield* atNow
      const run = yield* signedUp
      yield* Configuration.createBudget.run({ name: BudgetName.make("Home") }).pipe(run)

      const chequing = yield* Configuration.openAccount
        .run({ name: AccountName.make("Chequing"), kind: "checking", onBudget: true })
        .pipe(run)

      const savings = yield* Configuration.openAccount
        .run({ name: AccountName.make("Savings"), kind: "savings", onBudget: true })
        .pipe(run)

      const trace = yield* traceOf(
        TransactionActions.recordTransfer
          .run({
            from: chequing.id,
            to: savings.id,
            date: Day.make("2026-10-05"),
            amount: TransferAmount.make(dollars(100))
          })
          .pipe(run)
      )

      assert.deepStrictEqual(trace, [
        ...under(
          "RecordTransfer",
          inTransaction([
            ...under("Configuration.requireMonth", storedRead),
            ...under("Configuration.requireOpenAccount", storedRead),
            ...under("Configuration.requireOpenAccount", storedRead),
            ...under("Transactions.cards", under("TransactionsRepo.cards", ["LiveStore.query"])),
            ...under("Transactions.transfer", ["TransactionsRepo.record"])
          ])
        ),
        "RecordTransfer > LiveStore.commit",
        "RecordTransfer > LiveStore.reachedLeader"
      ])
    }).pipe(Effect.provide(Traced))
  )

  it.effect(
    "adding a budget records it, starts it and opens it, opening checks it is the person's, and listing reads each one's setup",
    () =>
      Effect.gen(function* () {
        yield* atNow
        const run = yield* signedUp
        const listing = (root: string) => [root, ...sql("BudgetsRepo.live").map((step) => `${root} > ${step}`)]
        const setupRead = ["Configuration.setup", ...storedRead.map((step) => `Configuration.setup > ${step}`)]

        const newBudgetTrace = yield* traceOf(Budgets.newBudget.run({}).pipe(run))
        assert.deepStrictEqual(newBudgetTrace, [
          ...under(
            "NewBudget",
            inTransaction([
              "Budgets.add",
              ...[
                ...sql("BudgetsRepo.recorded"),
                ...sql("BudgetsRepo.insert"),
                ...sql("BudgetsRepo.insert"),
                ...sql("BudgetsRepo.open")
              ].map((step) => `Budgets.add > ${step}`),
              ...under("Identity.today", [
                ...under("Identity.dayClock", ["IdentityRepo.findUser", "IdentityRepo.findUser > sqlite"])
              ]),
              ...under("Configuration.createBudget", [...storedRead, "ConfigurationRepo.record"])
            ])
          ),
          "NewBudget > LiveStore.commit",
          "NewBudget > LiveStore.reachedLeader"
        ])
        const added = (yield* Budgets.listBudgets.run({}).pipe(run)).open
        const openBudgetTrace = yield* traceOf(Budgets.openBudget.run({ budgetId: added }).pipe(run))
        assert.deepStrictEqual(
          openBudgetTrace,
          under(
            "OpenBudget",
            inTransaction([
              "Budgets.open",
              ...[...listing("Budgets.list"), ...sql("BudgetsRepo.open")].map((step) => `Budgets.open > ${step}`)
            ])
          )
        )
        const listBudgetsTrace = yield* traceOf(Budgets.listBudgets.run({}).pipe(run))
        assert.deepStrictEqual(
          listBudgetsTrace,
          under(
            "ListBudgets",
            inTransaction([
              ...listing("Budgets.list"),
              "Budgets.opened",
              ...[...listing("Budgets.list"), ...sql("BudgetsRepo.opened")].map((step) => `Budgets.opened > ${step}`),
              ...setupRead,
              ...setupRead
            ])
          )
        )
      }).pipe(Effect.provide(Traced))
  )
})
