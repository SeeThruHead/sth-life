import { BunCrypto } from "@effect/platform-bun"
import { Config, Console, Effect, Layer, References, Schema } from "effect"
import { Command, Flag } from "effect/cli"
import * as Database from "@sth-life/framework/Database.ts"
import { Identity } from "@sth-life/framework/identity/Identity.ts"
import { IdentityRepo } from "@sth-life/framework/identity/IdentityRepo.ts"
import { Passwords } from "@sth-life/framework/identity/Passwords.ts"
import { UserAdmin } from "@sth-life/framework/identity/UserAdmin.ts"
import { withPlatform } from "./Migrations.ts"

export type Apps = Readonly<Record<string, Database.Migrations>>

export class UnknownApp extends Schema.TaggedError<UnknownApp, { readonly brand: unique symbol }>()("UnknownApp", {
  app: Schema.String,
  known: Schema.Array(Schema.String)
}) {
  override get message() {
    return `No app "${this.app}" with users here; use one of: ${this.known.join(", ")}`
  }
}

const DataDir = Config.String("DATA_DIR").pipe(Config.withDefault("/data"))

export const usersOf = (filename: string, migrations: Database.Migrations): Layer.Layer<UserAdmin> =>
  UserAdmin.layer.pipe(
    Layer.provideMerge(Identity.layerNoDeps),
    Layer.provideMerge(IdentityRepo.layer),
    Layer.provide(Database.layer({ filename, migrations: withPlatform(migrations) })),
    Layer.provide([Passwords.bun, BunCrypto.layer]),
    Layer.orDie
  )

export const bootstrapToken = Effect.fnUntraced(function* (apps: Apps, app: string, rotate: boolean) {
  const migrations = apps[app]

  if (migrations === undefined) return yield* new UnknownApp({ app, known: Object.keys(apps) })
  const root = yield* DataDir

  return yield* Effect.flatMap(UserAdmin, (users) => users.bootstrap(rotate)).pipe(
    Effect.provide(usersOf(`${root}/${app}/${app}.db`, migrations))
  )
})

const quiet = Effect.provideService(References.MinimumLogLevel, "None")

export const command = (apps: Apps) => {
  const bootstrap = Command.make(
    "bootstrap",
    {
      app: Flag.String("app").pipe(Flag.withDescription(`The app to bootstrap: ${Object.keys(apps).join(", ")}`)),
      rotate: Flag.Boolean("rotate").pipe(
        Flag.withDescription("Revoke the super admin's token and print a new one"),
        Flag.withDefault(false)
      )
    },
    ({ app, rotate }) => Effect.flatMap(quiet(bootstrapToken(apps, app, rotate)), (token) => Console.log(token))
  ).pipe(
    Command.withDescription(
      "Create the app's super admin and print only its token; fails if one exists unless --rotate is given"
    )
  )

  return Command.make("sth-life").pipe(
    Command.withSubcommands([Command.make("admin").pipe(Command.withSubcommands([bootstrap]))])
  )
}

export const reported = <A, E, R>(program: Effect.Effect<A, E, R>) =>
  program.pipe(
    Effect.tapError((error) =>
      Console.error(Schema.is(Schema.Struct({ message: Schema.String }))(error) ? error.message : String(error))
    )
  )
