import { Context, Effect, Layer, MutableRef, Option, Tracer } from "effect"

const pathOf = (span: Tracer.NativeSpan): string =>
  Option.match(
    Option.filter(span.parent, (parent) => parent instanceof Tracer.NativeSpan),
    {
      onNone: () => span.name,
      onSome: (parent) => `${pathOf(parent)} > ${span.name}`
    }
  )

export class Traces extends Context.Service<
  Traces,
  {
    readonly paths: Effect.Effect<ReadonlyArray<string>>
    attributesOf(name: string): Effect.Effect<Readonly<Record<string, unknown>>>
    readonly clear: Effect.Effect<void>
  }
>()("@sth-life/framework/Traces") {
  static readonly layer: Layer.Layer<Traces> = Layer.unwrap(
    Effect.sync(() => {
      const recorded = MutableRef.make<ReadonlyArray<Tracer.NativeSpan>>([])

      const tracer = Tracer.make({
        span: (options) => {
          const span = new Tracer.NativeSpan(options)
          MutableRef.update(recorded, (spans) => [...spans, span])

          return span
        }
      })

      const spans = Effect.sync(() => MutableRef.get(recorded))

      return Layer.mergeAll(
        Layer.succeed(Tracer.Tracer, tracer),
        Layer.succeed(
          Traces,
          Traces.of({
            paths: Effect.map(spans, (all) => all.map(pathOf)),
            attributesOf: (name) =>
              Effect.map(spans, (all) => Object.fromEntries(all.find((span) => span.name === name)?.attributes ?? [])),
            clear: Effect.sync(() => MutableRef.set(recorded, []))
          })
        )
      )
    })
  )
}
