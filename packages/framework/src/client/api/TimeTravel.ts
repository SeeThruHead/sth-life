import { Clock, Context, DateTime, Duration, Effect, Layer, Option } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse, HttpIncomingMessage } from "effect/http"
import type { Day } from "@sth-life/kernel/Day.ts"
import { TravelledNow, path, travelledClock } from "../../TimeTravelContract.ts"

const readNow = (client: HttpClient.HttpClient, origin: string) =>
  client
    .get(`${origin}${path}`, { headers: { "cache-control": "no-cache" } })
    .pipe(
      Effect.flatMap(HttpClientResponse.filterStatusOk),
      Effect.flatMap(HttpIncomingMessage.schemaBodyJson(TravelledNow)),
      Effect.timeout(Duration.seconds(2)),
      Effect.option
    )

export class TimeTravel extends Context.Service<
  TimeTravel,
  {
    readonly travelling: boolean
    readonly clock: Clock.Clock
    readonly travelTo: (to: Day) => Effect.Effect<void>
  }
>()("framework/client/TimeTravel") {
  static readonly layer = (origin: string): Layer.Layer<TimeTravel> =>
    Layer.effect(
      TimeTravel,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient
        const base = yield* Effect.clockWith(Effect.succeed)
        const read = yield* readNow(client, origin)

        const offset = Option.match(read, {
          onNone: () => 0,
          onSome: ({ now }) => DateTime.toEpochMillis(now) - base.currentTimeMillisUnsafe()
        })

        const travelTo = (to: Day) =>
          HttpClientRequest.post(`${origin}${path}`).pipe(
            HttpClientRequest.bodyJsonUnsafe({ to }),
            client.execute,
            Effect.flatMap(HttpClientResponse.filterStatusOk),
            Effect.asVoid,
            Effect.orDie
          )

        return TimeTravel.of({ travelling: Option.isSome(read), clock: travelledClock(base, () => offset), travelTo })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))

  static readonly withClock = (origin: string) =>
    Layer.effect(
      Clock.Clock,
      Effect.map(TimeTravel, (travel) => travel.clock)
    ).pipe(Layer.provideMerge(TimeTravel.layer(origin)))
}
