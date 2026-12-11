import { rewardWeekTest } from "./RewardWeekTest.ts"

export default rewardWeekTest({
  id: "rewards-week-overlapping-ticks",
  model: { ticks: "overlapping", opsBeforeYield: 16 }
})
