import { Config, Context, Effect, Layer, Option } from "effect"
import type { UserId } from "@sth-life/kernel/Ids.ts"
import { ActorResolver } from "./Authentication.ts"
import { isSuperAdmin } from "./identity/SuperAdmin.ts"

export const passwordPrefix = "password|"

const pocketId = "pocket-id:"
const username = "username:"

export const entries = (text: string): ReadonlyArray<string> =>
  text
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry !== "")

const isPocketIdLogin = (subject: string, id: string) => {
  if (subject.startsWith(passwordPrefix)) return false

  return subject.endsWith(`|${id}`)
}

const matches = (entry: string, subject: string): boolean => {
  if (entry.startsWith(username)) return subject === `${passwordPrefix}${entry.slice(username.length).toLowerCase()}`

  if (entry.startsWith(pocketId)) return isPocketIdLogin(subject, entry.slice(pocketId.length))

  return false
}

export const isAdmin = (admins: ReadonlyArray<string>, subject: string): boolean =>
  isSuperAdmin(subject) || admins.some((entry) => matches(entry, subject))

export const AdminsConfig = Config.all({
  own: Config.String("ADMINS").pipe(Config.withDefault("")),
  suite: Config.String("SUITE_ADMINS").pipe(Config.withDefault(""))
}).pipe(Config.map(({ own, suite }) => [...entries(suite), ...entries(own)]))

export class Admins extends Context.Service<
  Admins,
  {
    readonly check: (userId: UserId) => Effect.Effect<boolean>
  }
>()("sth-life/framework/Admins") {}

export const layer: Layer.Layer<Admins, Config.ConfigError, ActorResolver> = Layer.effect(
  Admins,
  Effect.gen(function* () {
    const admins = yield* AdminsConfig
    const resolver = yield* ActorResolver

    const check = Effect.fn("Admins.check")(function* (userId: UserId) {
      const subject = yield* resolver.subjectOf(userId)

      return Option.match(subject, { onNone: () => false, onSome: (found) => isAdmin(admins, found) })
    })

    return Admins.of({ check })
  })
)
