import { Effect, Schema } from "effect"
import * as Workflow from "@sth-life/framework/Workflow.ts"
import { isPerfect } from "@sth-life/habits-contract/Events.ts"
import { WeekScore } from "@sth-life/habits-contract/Events.ts"
import { Cents, RewardId } from "@sth-life/rewards-slice/Api.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import {
  CategoryFound,
  Held,
  Paid,
  Room,
  hasRoom,
  kindFor,
  otherKind,
  scoreKey,
  toMilliunits
} from "../../domains/rewards/Week.ts"
import type { WishKind } from "@sth-life/wish-farm-contract/WishFarm.ts"
import { Peers } from "./peers.ts"
import type { Refused, Unreachable } from "./peers.ts"

export const WeekInput = Schema.Struct({
  rewardId: RewardId,
  person: Schema.String,
  habitId: Schema.String,
  week: Day,
  amount: Cents
})
export type WeekInput = typeof WeekInput.Type

const refusedAs =
  <B>(make: (refused: Refused) => B) =>
  <A, R>(effect: Effect.Effect<A, Refused | Unreachable, R>): Effect.Effect<A | B, Unreachable, R> =>
    Effect.catchTag(effect, "Refused", (refused) => Effect.succeed(make(refused)))

const notHeld = (note: string): Held => ({ held: false, note })

const pay = Effect.fnUntraced(function* (input: WeekInput, runId: string, categoryId: string, kind: WishKind) {
  const peers = yield* Peers
  const fundAs = (as: WishKind) =>
    Effect.map(
      peers.fund({
        person: input.person,
        commandId: `${runId}:pay:${as}`,
        kind: as,
        amount: input.amount,
        fromCategoryId: categoryId
      }),
      (wishName): Paid => ({ kind: as, wishName, note: null })
    )

  const either = Effect.catchTag(fundAs(kind), "Refused", () => fundAs(otherKind(kind)))

  return yield* refusedAs((refused): Paid => ({ kind: "kept", wishName: null, note: refused.reason }))(either)
})

export const rewardWeek = Workflow.make(
  "RewardWeek",
  WeekInput,
  Effect.fnUntraced(function* (input: WeekInput, steps: Workflow.Steps) {
    const peers = yield* Peers
    const room = yield* steps.step(
      "room",
      Schema.NullOr(Room),
      peers.currentMonth(input.person).pipe(
        Effect.map((month): Room => ({ month: month.month, room: hasRoom(month.readyToAssign, input.amount) })),
        refusedAs(() => null)
      )
    )
    const category = yield* steps.step(
      "category",
      CategoryFound,
      peers.ensureCategory(input.person, `${steps.runId}:category`).pipe(
        Effect.map((categoryId): CategoryFound => ({ found: true, categoryId })),
        refusedAs((refused): CategoryFound => ({ found: false, note: refused.reason }))
      )
    )
    const held = yield* steps.step("hold", Held, hold(input, steps.runId, room, category))
    if (!held.held) return
    const score = yield* steps.waitFor("score", scoreKey(input.person, input.habitId, input.week), WeekScore)
    yield* steps.step("pay", Paid, pay(input, steps.runId, held.categoryId, kindFor(isPerfect(score))))
  })
)

const hold = (
  input: WeekInput,
  runId: string,
  room: Room | null,
  category: CategoryFound
): Effect.Effect<Held, Unreachable, Peers> => {
  if (room === null) return Effect.succeed(notHeld("YNAB isn't connected"))
  if (!room.room) return Effect.succeed(notHeld("there wasn't enough in Ready to Assign"))
  if (!category.found) return Effect.succeed(notHeld(category.note))
  const categoryId = category.categoryId

  return Effect.flatMap(Peers, (peers) =>
    peers.assign({
      person: input.person,
      commandId: `${runId}:hold`,
      categoryId,
      month: room.month,
      change: toMilliunits(input.amount)
    })
  ).pipe(
    Effect.as<Held>({ held: true, categoryId }),
    refusedAs((refused) => notHeld(refused.reason))
  )
}
