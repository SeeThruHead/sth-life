import { Context, Effect, Layer, Ref, Semaphore } from "effect"
import { reversed, reversible } from "../../Live.ts"
import type { LiveError, Reversal } from "../../Live.ts"
import type { Reverse } from "../../Reversal.ts"

export type Standing = { readonly canUndo: boolean; readonly canRedo: boolean }

type Step = ReadonlyArray<Reversal>

type Stacks = { readonly from: ReadonlyArray<Step>; readonly to: ReadonlyArray<Step> }

export class History extends Context.Service<
  History,
  {
    record<A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R>
    readonly undo: Effect.Effect<void, LiveError>
    readonly redo: Effect.Effect<void, LiveError>
    readonly standing: Effect.Effect<Standing>
  }
>()("framework/client/History") {
  static readonly layer = (reverse: Reverse): Layer.Layer<History> =>
    Layer.effect(
      History,
      Effect.gen(function* () {
        const done = yield* Ref.make<ReadonlyArray<Step>>([])
        const undone = yield* Ref.make<ReadonlyArray<Step>>([])
        const one = yield* Semaphore.make(1)

        const shifted = Effect.fnUntraced(function* (stacks: Stacks) {
          const [last, ...rest] = stacks.from

          if (last === undefined) return stacks
          const back = yield* reversed(reverse, last)

          return { from: rest, to: back.length === 0 ? stacks.to : [back, ...stacks.to] }
        })

        const shift = (from: Ref.Ref<ReadonlyArray<Step>>, to: Ref.Ref<ReadonlyArray<Step>>) =>
          Semaphore.withPermits(
            one,
            1
          )(
            Effect.gen(function* () {
              const next = yield* shifted({ from: yield* Ref.get(from), to: yield* Ref.get(to) })
              yield* Ref.set(from, next.from)
              yield* Ref.set(to, next.to)
            })
          )

        const kept = (reversals: ReadonlyArray<Reversal>) =>
          reversals.length === 0
            ? Effect.void
            : Effect.andThen(
                Ref.update(done, (steps) => [reversals, ...steps]),
                Ref.set(undone, [])
              )

        return History.of({
          record: (effect) =>
            Semaphore.withPermits(
              one,
              1
            )(
              Effect.flatMap(reversible(reverse, effect), ({ result, reversals }) => Effect.as(kept(reversals), result))
            ),
          undo: shift(done, undone),
          redo: shift(undone, done),
          standing: Effect.map(Effect.all([Ref.get(done), Ref.get(undone)]), ([past, future]) => ({
            canUndo: past.length > 0,
            canRedo: future.length > 0
          }))
        })
      })
    )
}
