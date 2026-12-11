import { Effect } from "effect"
import type { Duration } from "effect"
import { Bus } from "./Bus.ts"
import { BusRepo } from "./BusRepo.ts"

const batch = 100

export const relay = Effect.fnUntraced(function* (publisher: string, every: Duration.Input) {
  const bus = yield* Bus
  const repo = yield* BusRepo

  const step = Effect.gen(function* () {
    const rows = yield* repo.waiting(batch)
    const last = rows.at(-1)

    if (last === undefined) return

    yield* bus.append(
      publisher,
      rows.map(({ seq: _seq, ...event }) => event)
    )
    yield* repo.sent(last.seq)
  })

  return yield* step.pipe(
    Effect.catchDefect((defect) => Effect.logError("relaying events to the bus failed; retrying", defect)),
    Effect.andThen(Effect.sleep(every)),
    Effect.forever,
    Effect.annotateLogs({ relaying: publisher })
  )
})
