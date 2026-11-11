import { Effect, Stream } from "effect"

const holdPage = (event: Event) => event.preventDefault()

export const whileSaving = <A>(saving: boolean): Stream.Stream<A> =>
  saving
    ? Stream.callback<A>(() =>
        Effect.acquireRelease(
          Effect.sync(() => globalThis.addEventListener("beforeunload", holdPage)),
          () => Effect.sync(() => globalThis.removeEventListener("beforeunload", holdPage))
        )
      )
    : Stream.empty
