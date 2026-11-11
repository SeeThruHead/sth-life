import { DateTime, Effect, Option } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Identity } from "./identity/Identity.ts"
import { TimeTravel, durationUntil } from "./TimeTravel.ts"
import { TravelTo, TravelledNow, path } from "./TimeTravelContract.ts"

type Travelling = TimeTravel["Service"]

const failure = (status: number, message: string) => HttpServerResponse.json({ error: message }, { status })

const unreadable = () => failure(400, "Send the day to travel to as YYYY-MM-DD")

const current = Effect.flatMap(DateTime.now, (now) => HttpServerResponse.schemaJson(TravelledNow)({ now })).pipe(
  Effect.orDie
)

const travel = Effect.fnUntraced(function* (travelling: Travelling, identity: Identity["Service"]) {
  const actor = yield* Actor
  const { to } = yield* HttpServerRequest.schemaBodyJson(TravelTo)
  const clock = yield* identity.dayClock(actor.userId)
  const now = yield* DateTime.now
  yield* travelling.travel(durationUntil(now, clock, to))

  return yield* current
})

const travelled = (identity: Identity["Service"]) => (travelling: Travelling) =>
  travel(travelling, identity).pipe(
    Effect.catchTags({
      TravelledBackwards: (error) => failure(409, error.message),
      SchemaError: unreadable,
      HttpServerError: unreadable
    }),
    Effect.orDie
  )

const notTravelling = Effect.succeed(HttpServerResponse.empty({ status: 404 }))

export const reading = HttpRouter.use(
  Effect.fnUntraced(function* (router) {
    const travelling = yield* Effect.serviceOption(TimeTravel)

    yield* router.add("GET", path, Option.isSome(travelling) ? current : notTravelling)
  })
)

export const travelling = HttpRouter.use(
  Effect.fnUntraced(function* (router) {
    const identity = yield* Identity
    const found = yield* Effect.serviceOption(TimeTravel)

    yield* router.add("POST", path, Option.match(found, { onNone: () => notTravelling, onSome: travelled(identity) }))
  })
)
