import type { Plan } from "@sth-life/ynab/YnabClient.ts"

export const latestPlan = (plans: ReadonlyArray<Plan>): Plan | undefined =>
  plans
    .map((plan) => ({ plan, at: plan.last_modified_on ?? "" }))
    .toSorted((a, b) => b.at.localeCompare(a.at))
    .map((each) => each.plan)[0]
