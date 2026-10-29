import { Config, Effect, Layer, Option, Redacted, Schema } from "effect"
import { HttpClient, HttpClientRequest, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { RpcClient, RpcSerialization, RpcServer } from "effect/rpc"
import type { Rpc, RpcGroup } from "effect/rpc"

export const path = "/internal/rpc"

const keyHeader = "x-suite-key"

export const Person = Schema.String.check(Schema.isNonEmpty()).pipe(Schema.brand("Person"))
export type Person = typeof Person.Type

const passwordPrefix = "password|"

export const personOf = (app: string, subject: string): Person =>
  Person.make(subject.startsWith(passwordPrefix) ? `${app}/${subject}` : subject)

export const isShared = (person: Person): boolean => !person.includes(`/${passwordPrefix}`)

export const subjectFor = (app: string, person: Person): Option.Option<string> => {
  const local = `${app}/${passwordPrefix}`
  if (person.startsWith(local)) return Option.some(person.slice(app.length + 1))

  return isShared(person) ? Option.some(person) : Option.none()
}

export class PeerMissing extends Schema.TaggedError<PeerMissing, { readonly brand: unique symbol }>()("PeerMissing", {
  peer: Schema.String
}) {
  override get message() {
    return `${this.peer} isn't running in this suite`
  }
}

const pairOf = (entry: string): ReadonlyArray<readonly [string, string]> => {
  const at = entry.indexOf("=")
  const name = entry.slice(0, at).trim()
  const url = entry.slice(at + 1).trim()

  return at > 0 && name !== "" && url !== "" ? [[name, url]] : []
}

export const peersOf = (text: string): ReadonlyMap<string, string> => new Map(text.split(",").flatMap(pairOf))

const Key = Config.Redacted("SUITE_INTERNAL_KEY")

const Peers = Config.String("SUITE_PEERS").pipe(Config.withDefault(""), Config.map(peersOf))

export const guard = HttpRouter.middleware()(
  Effect.gen(function* () {
    const key = Option.map(yield* Config.option(Key), Redacted.value)

    return Effect.fnUntraced(function* (httpEffect) {
      const request = yield* HttpServerRequest.HttpServerRequest
      const sent = Option.fromNullishOr(request.headers[keyHeader])

      return Option.isSome(key) && Option.contains(sent, key.value)
        ? yield* httpEffect
        : HttpServerResponse.empty({ status: 401 })
    })
  })
)

export const serve = <R extends Rpc.Any, E, RH>(
  group: RpcGroup.RpcGroup<R>,
  handlers: Layer.Layer<Rpc.ToHandler<R>, E, RH>
) =>
  RpcServer.layerHttp({ group, path, protocol: "http" }).pipe(
    Layer.provide([handlers, RpcSerialization.layerNdjson]),
    Layer.provide(guard.layer)
  )

export const urlOf = Effect.fnUntraced(function* (peer: string) {
  return yield* Effect.fromOption(Option.fromNullishOr((yield* Peers).get(peer))).pipe(
    Effect.mapError(() => new PeerMissing({ peer }))
  )
})

export const running = Effect.map(Peers, (peers) => new Set(peers.keys()))

export const keyHeaderName = keyHeader

export const suiteKey = Effect.map(Key, Redacted.value)

export const client = Effect.fnUntraced(function* <R extends Rpc.Any>(peer: string, group: RpcGroup.RpcGroup<R>) {
  const key = Redacted.value(yield* Key)
  const url = yield* Effect.fromOption(Option.fromNullishOr((yield* Peers).get(peer))).pipe(
    Effect.mapError(() => new PeerMissing({ peer }))
  )
  const protocol = RpcClient.layerProtocolHttp({
    url: `${url}${path}`,
    transformClient: HttpClient.mapRequest(HttpClientRequest.setHeader(keyHeader, key))
  }).pipe(Layer.provide(RpcSerialization.layerNdjson))

  return yield* RpcClient.make(group).pipe(Effect.provide(protocol))
})
