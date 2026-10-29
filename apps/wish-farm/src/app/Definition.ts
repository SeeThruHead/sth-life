import { Effect, Layer } from "effect"
import { Toolkit } from "effect/ai"
import { AccountTools } from "@sth-life/framework/account/contract.ts"
import { AccountHandlers, AccountToolHandlers } from "@sth-life/framework/account/handlers.ts"
import { AdminHandlers, AdminToolHandlers } from "@sth-life/framework/AdminBackup.ts"
import { AdminTools } from "@sth-life/framework/AdminBackupContract.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import * as Life from "@sth-life/framework/Life.ts"
import { deliverer } from "@sth-life/framework/Outbox.ts"
import * as App from "@sth-life/platform/App.ts"
import { Budget } from "../domains/budget/Budget.ts"
import { BudgetRepo } from "../domains/budget/BudgetRepo.ts"
import { Vault } from "@sth-life/framework/Vault.ts"
import { ConnectorSource } from "../domains/budget/ConnectorSource.ts"
import { Plan } from "../domains/plan/Plan.ts"
import { PlanRepo } from "../domains/plan/PlanRepo.ts"
import { BudgetTools } from "../features/budget/contract.ts"
import { BudgetHandlers, BudgetToolHandlers } from "../features/budget/handlers.ts"
import { keepInStep } from "../features/budget/keepInStep.ts"
import { scheduledRefresh } from "../features/budget/scheduled.ts"
import { handOver, handingOver } from "../features/budget/handover.ts"
import { internal } from "../features/budget/public.ts"
import { PlanTools } from "../features/plan/contract.ts"
import { PlanHandlers, PlanToolHandlers } from "../features/plan/handlers.ts"
import { Api } from "./Api.ts"
import { RewardsTools } from "../features/rewards/contract.ts"
import { RewardsHandlers, RewardsToolHandlers } from "../features/rewards/handlers.ts"
import { schema } from "./LiveSchema.ts"
import { migrations } from "./migrations.ts"

export const version = "0.1.0"

const sources = Layer.mergeAll(ConnectorSource, Vault.fromConfig("BUDGET_TOKEN_KEY"))

export const domainsWith = <E, R>(budgetSources: Layer.Layer<Layer.Success<typeof sources>, E, R>) =>
  Layer.mergeAll(Plan.layerNoDeps, Budget.layerNoDeps).pipe(
    Layer.provide([PlanRepo.layer, BudgetRepo.layer]),
    Layer.provideMerge(budgetSources)
  )

const keepingInStep = Effect.map(Effect.context<Budget | Plan | Identity>(), (context) => [
  deliverer(Budget.keepInStep, (job) => keepInStep(job).pipe(Effect.provideContext(context))),
  deliverer(Budget.handingOver, (job) => handOver(job).pipe(Effect.provideContext(context)))
])

export const declarationWith = <E, R>(budgetSources: Layer.Layer<Layer.Success<typeof sources>, E, R>) => ({
  name: "wish-farm",
  version,
  migrations,
  live: schema,
  api: Api,
  handlers: Layer.mergeAll(AccountHandlers, AdminHandlers, BudgetHandlers, PlanHandlers, RewardsHandlers),
  tools: Toolkit.merge(AccountTools, AdminTools, BudgetTools, PlanTools, RewardsTools),
  toolHandlers: Layer.mergeAll(
    AccountToolHandlers,
    AdminToolHandlers,
    BudgetToolHandlers,
    PlanToolHandlers,
    RewardsToolHandlers
  ),
  domains: domainsWith(budgetSources),
  deliverers: keepingInStep,
  jobs: Layer.mergeAll(scheduledRefresh, handingOver),
  newUserPreferences: Life.standardPreferences,
  internal
})

export const declaration = declarationWith(sources)

export const definition = App.make(Life.app(declaration))
