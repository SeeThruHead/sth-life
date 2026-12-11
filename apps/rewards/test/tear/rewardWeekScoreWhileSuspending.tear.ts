import { rewardWeekTest } from "./RewardWeekTest.ts"

export default rewardWeekTest({
  id: "rewards-week-score-while-suspending",
  model: { ticks: "one worker", opsBeforeYield: 1 }
})
