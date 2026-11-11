import { Effect } from "effect"
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http"

export type Account = { readonly username: string; readonly password: string; readonly displayName: string }

export const healthOf = (url: string) =>
  HttpClient.get(`${url}/healthz`).pipe(
    Effect.flatMap((response) => response.text),
    Effect.provide(FetchHttpClient.layer)
  )

export const signUp = (url: string, account: Account) =>
  HttpClient.execute(HttpClientRequest.post(`${url}/auth/signup`).pipe(HttpClientRequest.bodyJsonUnsafe(account))).pipe(
    Effect.provide(FetchHttpClient.layer)
  )

export const signOut = (url: string) =>
  HttpClient.post(`${url}/auth/logout`).pipe(
    Effect.flatMap((response) => response.text),
    Effect.provide(FetchHttpClient.layer)
  )
