import { assert, describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { Cents, RewardId, RewardsRefused } from "../Api.ts"
import type { RewardView, WeekView } from "../Api.ts"
import { RewardsClient } from "./RewardsClient.ts"
import * as Slot from "./Slot.ts"
import { Message, initial, update } from "./Slot.ts"

const gym: RewardView = {
  id: RewardId.make("01900000-0000-7000-8000-000000000001"),
  habitId: "h-gym",
  habitName: "Gym",
  amount: Cents.make(25000),
  weeks: []
}

const overview = { unavailable: null, rewards: [gym] }

const week = (state: WeekView["state"], extra: Partial<WeekView> = {}): WeekView => ({
  week: Day.make("2026-10-25"),
  state,
  wishName: null,
  note: null,
  ...extra
})

const answering = (refuse: boolean) =>
  Layer.succeed(
    RewardsClient,
    RewardsClient.of({
      overview: refuse ? Effect.fail(new RewardsRefused({ reason: "no" })) : Effect.succeed(overview),
      start: () => (refuse ? Effect.fail(new RewardsRefused({ reason: "busy" })) : Effect.succeed(gym)),
      stop: () => Effect.void
    })
  )

const runFirst = (result: Slot.Return, refuse = false) =>
  Effect.provide(result.commands?.[0]?.effect ?? Effect.die("no command"), answering(refuse))

describe("the reward slot", () => {
  it.effect("opening loads the overview; starting adds the reward; stopping reloads; failures are shown", () =>
    Effect.gen(function* () {
      const opened = update(initial, Message.Opened({ opening: { habitId: "h-gym", habitName: "Gym" } }))
      const loadedMessage = yield* runFirst(opened)
      const refusedMessage = yield* runFirst(opened, true)
      const loaded = update(opened.model, Message.Loaded({ overview: { unavailable: null, rewards: [] } }))
      const pressed = update(
        loaded.model,
        Message.PressedStart({ habitId: "h-gym", habitName: "Gym", today: Day.make("2026-10-28") })
      )
      const startedMessage = yield* runFirst(pressed)
      const brokenMessage = yield* runFirst(pressed, true)
      const started = update(pressed.model, Message.Started({ reward: gym }))
      const stopping = update(started.model, Message.PressedStop({ rewardId: gym.id }))
      const stoppedMessage = yield* runFirst(stopping)
      const stopped = update(stopping.model, Message.Stopped())
      const failed = update(stopped.model, Message.Failed({ reason: "no" }))
      const closed = update(failed.model, Message.Closed())
      const startedBeforeLoading = update(initial, Message.Started({ reward: gym }))

      assert.deepStrictEqual(opened.model, { ...initial, open: { habitId: "h-gym", habitName: "Gym" }, busy: true })
      assert.deepStrictEqual(loadedMessage, Message.Loaded({ overview }))
      assert.deepStrictEqual(refusedMessage, Message.Failed({ reason: "no" }))
      assert.strictEqual(new RewardsRefused({ reason: "no" }).message, "no")
      assert.deepStrictEqual(startedMessage, Message.Started({ reward: gym }))
      assert.deepStrictEqual(brokenMessage, Message.Failed({ reason: "busy" }))
      assert.deepStrictEqual(Slot.rewardFor(started.model, "h-gym"), gym)
      assert.isFalse(started.model.busy)
      assert.deepStrictEqual(stoppedMessage, Message.Stopped())
      assert.strictEqual(stopped.commands?.length, 1)
      assert.deepStrictEqual([failed.model.error, failed.model.busy], ["no", false])
      assert.deepStrictEqual([closed.model.open, closed.model.error], [null, null])
      assert.deepStrictEqual(startedBeforeLoading.model.overview, null)
      assert.isUndefined(Slot.rewardFor(initial, "h-gym"))
    })
  )

  it("says what happened each week, in dollars", () => {
    assert.deepStrictEqual(
      [
        week("holding"),
        week("waiting"),
        week("treat", { wishName: "Tablet" }),
        week("treat"),
        week("saving", { wishName: "FHSA" }),
        week("kept", { note: "no saving is being funded" }),
        week("kept"),
        week("skipped", { note: "only $10 to assign" }),
        week("skipped"),
        week("stuck", { note: "YNAB is busy" }),
        week("stuck")
      ].map((each) => Slot.weekText(each, 25000)),
      [
        "$250 is being set aside",
        "$250 set aside, waiting for the week to end",
        "Perfect week: $250 went to Tablet",
        "Perfect week: $250 went to your wish",
        "Not perfect: $250 went to FHSA",
        "$250 stays in Habit reward: no saving is being funded",
        "$250 stays in Habit reward: Wish Farm couldn't take it",
        "Didn't count: only $10 to assign",
        "Didn't count: the money couldn't be set aside",
        "Trying again: YNAB is busy",
        "Trying again: something went wrong"
      ]
    )
    assert.deepStrictEqual(
      [Slot.weekLabel("2026-10-04"), Slot.weekLabel("2026-13-04"), Slot.money(1050), Slot.summary(gym)],
      [
        "Week of Oct 4",
        "Week of  4",
        "$10.50",
        "$250 on a perfect week of Gym: a perfect week goes to the treat Wish Farm is funding, any other week to the saving."
      ]
    )
  })
})
