import { Context, Effect, Layer, Option, Schema } from "effect"
import { HttpClient, HttpClientRequest, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { RpcMiddleware, RpcSerialization, RpcServer } from "effect/rpc"
import type { Rpc, RpcGroup } from "effect/rpc"
import { Actor } from "@sth-life/kernel/Actor.ts"
import { Unauthenticated } from "./Auth.ts"
import { ActorResolver } from "./Authentication.ts"
import * as Internal from "./Internal.ts"

export const path = "/internal/slice"

const personHeader = "x-suite-person"

const ndjson = "application/ndjson"

export const hostPath = (slice: string): `/slices/${string}/rpc` => `/slices/${slice}/rpc`

export class Caller extends Context.Service<Caller, { readonly person: Internal.Person }>()(
  "sth-life/framework/Slice/Caller"
) {}

export class SliceCaller extends RpcMiddleware.Service<SliceCaller, { provides: Caller }>()(
  "sth-life/framework/Slice/SliceCaller",
  { error: Unauthenticated }
) {}

const callerLayer = Layer.succeed(
  SliceCaller,
  SliceCaller.of((effect, { headers }) =>
    Option.match(Schema.decodeUnknownOption(Internal.Person)(headers[personHeader]), {
      onNone: () => Effect.fail(new Unauthenticated()),
      onSome: (person) => Effect.provideService(effect, Caller, Caller.of({ person }))
    })
  )
)

export const serve = <R extends Rpc.Any, E, RH>(
  group: RpcGroup.RpcGroup<R>,
  handlers: Layer.Layer<Rpc.ToHandler<R>, E, RH>
) =>
  RpcServer.layerHttp({ group, path, protocol: "http" }).pipe(
    Layer.provide([handlers, callerLayer, RpcSerialization.layerNdjson]),
    Layer.provide(Internal.guard.layer)
  )

type Peer = { readonly url: string; readonly key: string }

const forwarder = Effect.fnUntraced(
  function* (app: string, peer: Option.Option<Peer>, http: HttpClient.HttpClient, resolver: ActorResolver["Service"]) {
    const actor = yield* Actor
    const request = yield* HttpServerRequest.HttpServerRequest
    const target = yield* Effect.fromOption(peer)
    const subject = yield* Effect.flatMap(resolver.subjectOf(actor.userId), Effect.fromOption)
    const body = yield* request.text
    const answer = yield* http.execute(
      HttpClientRequest.post(`${target.url}${path}`).pipe(
        HttpClientRequest.setHeaders({
          [Internal.keyHeaderName]: target.key,
          [personHeader]: Internal.personOf(app, subject)
        }),
        HttpClientRequest.bodyText(body, ndjson)
      )
    )

    return HttpServerResponse.text(yield* answer.text, {
      status: answer.status,
      contentType: ndjson
    })
  },
  Effect.orElseSucceed(() => HttpServerResponse.empty({ status: 503 }))
)

export const forwarding = (app: string, slice: string) =>
  HttpRouter.use(
    Effect.fnUntraced(function* (router) {
      const http = yield* HttpClient.HttpClient
      const resolver = yield* ActorResolver
      const peer = yield* Effect.option(Effect.all({ url: Internal.urlOf(slice), key: Internal.suiteKey }))

      yield* router.add("POST", hostPath(slice), forwarder(app, peer, http, resolver))
    })
  )
