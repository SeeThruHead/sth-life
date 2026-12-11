import { Context, Effect, Layer, Option } from "effect"
import { Cookies, Headers, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { Actor } from "@sth-life/kernel/Actor.ts"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { Authenticated, Unauthenticated } from "./Auth.ts"
import * as Private from "./Private.ts"

export class ActorResolver extends Context.Service<
  ActorResolver,
  {
    readonly fromSession: (token: string) => Effect.Effect<Option.Option<UserId>>
    readonly fromApiToken: (token: string) => Effect.Effect<Option.Option<UserId>>
    readonly subjectOf: (userId: UserId) => Effect.Effect<Option.Option<string>>
    readonly userOf: (subject: string) => Effect.Effect<Option.Option<UserId>>
  }
>()("sth-life/framework/Authentication/ActorResolver") {}

export class AgentPrivacy extends Context.Service<
  AgentPrivacy,
  { readonly hidesFromAgents: (userId: UserId) => Effect.Effect<boolean> }
>()("sth-life/framework/Authentication/AgentPrivacy") {}

export class SessionCookie extends Context.Service<
  SessionCookie,
  { readonly name: string; readonly loginAttempt: string }
>()("sth-life/framework/Authentication/SessionCookie") {
  static readonly named = (app: string) => {
    const base = app.replaceAll("-", "_")

    return Layer.succeed(SessionCookie)(SessionCookie.of({ name: `${base}_session`, loginAttempt: `${base}_login` }))
  }
}

type Identify = {
  readonly resolver: ActorResolver["Service"]
  readonly cookie: string
}

const bearerToken = (headers: Headers.Headers): Option.Option<string> =>
  Headers.get(headers, "authorization").pipe(
    Option.filter((value) => value.startsWith("Bearer ")),
    Option.map((value) => value.slice("Bearer ".length).trim()),
    Option.filter((token) => token.length > 0)
  )

const sessionToken = (headers: Headers.Headers, cookie: string): Option.Option<string> =>
  Headers.get(headers, "cookie").pipe(
    Option.flatMap((header) => Option.fromNullishOr(Cookies.parseHeader(header)[cookie]))
  )

const resolveBearer = Effect.fn("Authentication.resolveBearer")(function* (
  identify: Identify,
  headers: Headers.Headers
) {
  const bearer = bearerToken(headers)

  if (Option.isNone(bearer)) return Option.none<UserId>()

  return yield* identify.resolver.fromApiToken(bearer.value)
})

const resolveAny = Effect.fn("Authentication.resolveAny")(function* (identify: Identify, headers: Headers.Headers) {
  if (Option.isSome(bearerToken(headers))) return yield* resolveBearer(identify, headers)

  const session = sessionToken(headers, identify.cookie)

  if (Option.isNone(session)) return Option.none<UserId>()

  return yield* identify.resolver.fromSession(session.value)
})

const identity = Effect.gen(function* () {
  const resolver = yield* ActorResolver
  const cookie = yield* SessionCookie

  return { resolver, cookie: cookie.name }
})

export const rpcLayer = Layer.effect(
  Authenticated,
  Effect.gen(function* () {
    const identify = yield* identity

    return Authenticated.of(
      Effect.fnUntraced(function* (effect, { headers }) {
        const userId = yield* resolveAny(identify, headers)

        if (Option.isNone(userId)) return yield* new Unauthenticated()

        return yield* Effect.provideService(effect, Actor, Actor.of({ userId: userId.value }))
      })
    )
  })
)

const shownToEveryone = (_userId: UserId) => Effect.succeed(false)

const actorMiddleware = (
  resolve: (identify: Identify, headers: Headers.Headers) => Effect.Effect<Option.Option<UserId>>,
  privacy: Effect.Effect<(userId: UserId) => Effect.Effect<boolean>>,
  signedOut: number
) =>
  HttpRouter.middleware<{ provides: Actor }>()(
    Effect.gen(function* () {
      const identify = yield* identity
      const hides = yield* privacy

      return (httpEffect) =>
        Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
          Effect.flatMap(resolve(identify, request.headers), (userId) =>
            Option.match(userId, {
              onNone: () => Effect.succeed(HttpServerResponse.empty({ status: signedOut })),
              onSome: (signedIn) =>
                Effect.flatMap(hides(signedIn), (hidden) =>
                  httpEffect.pipe(
                    Effect.provideService(Actor, Actor.of({ userId: signedIn })),
                    Effect.provideService(Private.Hidden, hidden)
                  )
                )
            })
          )
        )
    })
  )

const agentPrivacy = Effect.map(Effect.serviceOption(AgentPrivacy), (privacy) =>
  Option.match(privacy, { onNone: () => shownToEveryone, onSome: (found) => found.hidesFromAgents })
)

export const bearerMiddleware = actorMiddleware(resolveBearer, agentPrivacy, 401)

export const sessionMiddleware = actorMiddleware(resolveAny, Effect.succeed(shownToEveryone), 401)

export const quietSessionMiddleware = actorMiddleware(resolveAny, Effect.succeed(shownToEveryone), 204)
