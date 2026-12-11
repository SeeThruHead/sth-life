import { assert, choice, test, type Choice } from "@anomaly/tear/mbt"
import { type Act, key, type Model, rewardWeekHost, runId } from "./RewardWeekHost.ts"

const timesCalled = (calls: ReadonlyArray<string>, verb: string) =>
  calls.filter((call) => call.startsWith(`${verb} `) && call.includes(runId)).length

export const rewardWeekTest = ({ id, model }: { readonly id: string; readonly model: Model }) => {
  const rewards = rewardWeekHost(model)

  return test<Act, undefined, { rewards: typeof rewards }>({
    id,
    description: `with ${model.ticks} ticks, yielding every ${model.opsBeforeYield} ops, a reward week holds once, settles once, and never waits for a score that has already arrived`,
    maxSteps: 6,
    concurrency: 2,
    hosts: { rewards },
    choices: (): Array<Choice<Act>> => [
      choice<Act>({ op: "begin" }),
      choice<Act>({ op: "tick" }, 3),
      choice<Act>({ op: "scored", score: 1 })
    ],
    act(w, action) {
      w.hosts.rewards.send(action)
    },
    check(w) {
      const { run, scoreArrived, calls } = w.snapshots.rewards
      const waitingForArrivedScore = run?.status === "waiting" && run.waitingFor === key && scoreArrived

      assert(
        !waitingForArrivedScore,
        "never-waits-for-an-arrived-score",
        `the run waits for ${key}, which has already arrived`
      )
      assert(
        timesCalled(calls, "hold") <= 1,
        "holds-once",
        `held ${timesCalled(calls, "hold")} times: ${calls.join("; ")}`
      )
      assert(
        timesCalled(calls, "settle") <= 1,
        "settles-once",
        `settled ${timesCalled(calls, "settle")} times: ${calls.join("; ")}`
      )
    }
  })
}
