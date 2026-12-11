import { Context, Effect, Layer, Schema } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http"

const Failure = Schema.Struct({ error: Schema.String })

export type Credentials = {
  readonly username: string
  readonly password: string
  readonly displayName?: string
}

export class AuthClient extends Context.Service<
  AuthClient,
  {
    signUp(credentials: Credentials): Effect.Effect<void, string>
    logIn(credentials: Credentials): Effect.Effect<void, string>
    logOut: Effect.Effect<void>
  }
>()("framework/client/AuthClient") {
  static readonly layer = (origin: string): Layer.Layer<AuthClient> =>
    Layer.effect(
      AuthClient,
      Effect.gen(function* () {
        const client = yield* HttpClient.HttpClient

        const post = Effect.fnUntraced(function* (path: string, body: object) {
          const response = yield* HttpClientRequest.post(`${origin}${path}`).pipe(
            HttpClientRequest.bodyJsonUnsafe(body),
            client.execute,
            Effect.mapError(() => "The server can't be reached. Check your connection and try again.")
          )

          if (response.status < 400) return

          const failure = yield* response.json.pipe(
            Effect.flatMap(Schema.decodeUnknownEffect(Failure)),
            Effect.mapError(() => `The server answered ${response.status}`)
          )

          return yield* Effect.fail(failure.error)
        })

        return AuthClient.of({
          signUp: (credentials) => post("/auth/signup", credentials),
          logIn: (credentials) => post("/auth/login", credentials),
          logOut: post("/auth/logout", {}).pipe(Effect.ignore)
        })
      })
    ).pipe(Layer.provide(FetchHttpClient.layer))
}
