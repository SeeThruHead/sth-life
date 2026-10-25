import { Duration, Effect, Option, Schema } from "effect"
import { Cookies, Headers, HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { SessionCookie } from "../Authentication.ts"
import { DisplayName, Password, Username } from "../identity/Account.ts"
import * as Sessions from "./sessions.ts"

const SignUpBody = Schema.Struct({ username: Username, password: Password, displayName: DisplayName })

const LogInBody = Schema.Struct({ username: Username, password: Password })

export type CookiePolicy = { readonly secure: boolean }

const cookieOptions = (policy: CookiePolicy) =>
  ({
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    secure: policy.secure,
    maxAge: Duration.days(30)
  }) as const

const failure = (status: number, message: string) => HttpServerResponse.json({ error: message }, { status })

const withSession = (policy: CookiePolicy, cookie: string) => (secret: string) =>
  HttpServerResponse.setCookie(HttpServerResponse.empty(), cookie, secret, cookieOptions(policy))

const invalid = (error: { readonly message: string }) => failure(400, error.message)

const sessionToken = (request: HttpServerRequest.HttpServerRequest, cookie: string): Option.Option<string> =>
  Headers.get(request.headers, "cookie").pipe(
    Option.flatMap((header) => Option.fromNullishOr(Cookies.parseHeader(header)[cookie]))
  )

type Needs = Effect.Services<ReturnType<typeof Sessions.signUp>>

const signUp = (policy: CookiePolicy, cookie: string) =>
  HttpServerRequest.schemaBodyJson(SignUpBody).pipe(
    Effect.flatMap(Sessions.signUp),
    Effect.flatMap(withSession(policy, cookie)),
    Effect.catchTags({
      UsernameTaken: (error) => failure(409, error.message),
      SchemaError: invalid
    })
  )

const logIn = (policy: CookiePolicy, cookie: string) =>
  HttpServerRequest.schemaBodyJson(LogInBody).pipe(
    Effect.flatMap(Sessions.logIn),
    Effect.flatMap(withSession(policy, cookie)),
    Effect.catchTags({
      BadCredentials: (error) => failure(401, error.message),
      SchemaError: () => failure(401, "That username and password don't match")
    })
  )

const logOut = Effect.fnUntraced(function* (cookie: string) {
  const request = yield* HttpServerRequest.HttpServerRequest
  yield* Option.match(sessionToken(request, cookie), { onNone: () => Effect.void, onSome: Sessions.logOut })

  return yield* HttpServerResponse.expireCookie(HttpServerResponse.empty(), cookie, { path: "/" })
})

export const layer = (policy: CookiePolicy, passwordLogin: boolean) =>
  HttpRouter.use(
    Effect.fnUntraced(function* (router) {
      const context = yield* Effect.context<Needs>()
      const cookie = (yield* SessionCookie).name
      const disabled = failure(403, "Use Pocket ID to sign in")

      yield* router.add(
        "POST",
        "/auth/signup",
        (passwordLogin ? signUp(policy, cookie) : disabled).pipe(Effect.provideContext(context))
      )
      yield* router.add(
        "POST",
        "/auth/login",
        (passwordLogin ? logIn(policy, cookie) : disabled).pipe(Effect.provideContext(context))
      )
      yield* router.add("POST", "/auth/logout", logOut(cookie).pipe(Effect.provideContext(context)))
    })
  )
