import { setup as workflows } from "@sth-life/framework/WorkflowRepo.ts"
import * as Rewards from "../domains/rewards/migrations.ts"

export const migrations = {
  "2026103001_rewards_workflows": workflows,
  "2026103002_rewards_rewards": Rewards.setup,
  "2026103101_rewards_restart_first_design_runs": Rewards.restartFirstDesignRuns
}
