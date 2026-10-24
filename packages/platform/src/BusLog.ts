import { Effect, Layer, PubSub, Stream } from "effect"
import { Bus } from "@sth-life/framework/Bus.ts"
import type { Outgoing } from "@sth-life/framework/Bus.ts"
import * as Database from "@sth-life/framework/Database.ts"
import { BusLogRepo, migrations } from "./BusLogRepo.ts"

type Appended = { readonly publisher: string; readonly seq: number }

const make = Effect.gen(function* () {
  const repo = yield* BusLogRepo
  const news = yield* PubSub.unbounded<Appended>()

  const append = Effect.fn("Bus.append")(function* (publisher: string, events: ReadonlyArray<Outgoing>) {
    const seq = yield* repo.append(publisher, events)

    yield* PubSub.publish(news, { publisher, seq })
  })

  const appended = (publisher: string) =>
    Stream.fromPubSub(news).pipe(
      Stream.filter((item) => item.publisher === publisher),
      Stream.map((item) => item.seq)
    )

  return Bus.of({ append, after: repo.after, appended })
})

export const layer = (filename: string): Layer.Layer<Bus> =>
  Layer.effect(Bus, make).pipe(
    Layer.provide(BusLogRepo.layer),
    Layer.provide(Database.layer({ filename, migrations })),
    Layer.orDie
  )
