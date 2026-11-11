import { BunCrypto, BunHttpServer, BunRuntime, BunServices } from "@effect/platform-bun"
import { Clock, Config, Console, Context, DateTime, Duration, Effect, Layer, Option, Schema } from "effect"
import { FetchHttpClient, HttpServer } from "effect/http"
import { migrations as own } from "../src/app/migrations.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"
import { declaration, version } from "../src/app/Definition.ts"
import * as Life from "@sth-life/framework/Life.ts"
import * as Database from "@sth-life/framework/Database.ts"
import { BusRepo } from "@sth-life/framework/BusRepo.ts"
import { Publisher } from "@sth-life/framework/Publisher.ts"
import * as Snapshot from "@sth-life/framework/Snapshot.ts"
import * as Observability from "@sth-life/framework/Observability.ts"
import { travelledClock } from "@sth-life/framework/TimeTravelContract.ts"

const migrations = withPlatform(own)

const StartsAt = Config.schema(Schema.DateTimeUtcFromString, "STARTS_AT")

const startingClock = Layer.effect(
  Clock.Clock,
  Effect.gen(function* () {
    const startsAt = yield* StartsAt
    const base = yield* Effect.clockWith(Effect.succeed)
    const offsetMillis = DateTime.toEpochMillis(startsAt) - base.currentTimeMillisUnsafe()

    return travelledClock(base, () => offsetMillis)
  }).pipe(Effect.orDie)
)

const settings = Config.all({
  port: Config.Int("PORT"),
  dataDir: Config.String("DATA_DIR"),
  collector: Config.URL("COLLECTOR_URL"),
  clientRoot: Config.String("CLIENT_DIR")
})

const App = Effect.gen(function* () {
  const { port, dataDir, collector, clientRoot } = yield* settings

  const built = yield* Layer.build(
    Life.assemble(declaration, {
      cookie: { secure: false },
      clientRoot: Option.some(clientRoot),
      oidc: Option.none(),
      collector: Option.some(collector)
    }).pipe(
      Layer.provideMerge(
        BunHttpServer.layer({ port, hostname: "127.0.0.1", gracefulShutdownTimeout: Duration.seconds(1) })
      ),
      Layer.provide(
        Layer.mergeAll(Snapshot.layer("habits", Effect.void), Publisher.layer.pipe(Layer.provide(BusRepo.layer))).pipe(
          Layer.provideMerge(Database.layer({ filename: `${dataDir}/habits.db`, migrations }))
        )
      ),
      Layer.provide([BunCrypto.layer, FetchHttpClient.layer]),
      Layer.provide(
        Observability.layer({
          endpoint: Option.some(collector),
          serviceName: "habits",
          serviceVersion: version,
          tracerExportInterval: "200 millis"
        })
      )
    )
  )

  yield* Console.log(
    JSON.stringify({ baseUrl: HttpServer.formatAddress(Context.get(built, HttpServer.HttpServer).address) })
  )

  return yield* Effect.never
})

BunRuntime.runMain(App.pipe(Effect.scoped, Effect.provide([startingClock, BunServices.layer])))
