import { assert, describe, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { ConfigProvider, Effect, FileSystem } from "effect"
import { Command } from "effect/cli"
import { TestConsole } from "effect/testing"
import { identity } from "@sth-life/framework/identity/migrations.ts"
import { bootstrapToken, command, reported } from "./AdminCli.ts"

const apps = { notes: { "9000_identity": identity } }

const inFolder = Effect.fnUntraced(
  function* <A, E, R>(effect: (root: string) => Effect.Effect<A, E, R>) {
    const fs = yield* FileSystem.FileSystem
    const root = yield* fs.makeTempDirectoryScoped()
    yield* fs.makeDirectory(`${root}/notes`)

    return yield* effect(root).pipe(
      Effect.provide(ConfigProvider.layer(ConfigProvider.fromUnknown({ DATA_DIR: root })))
    )
  },
  Effect.scoped,
  Effect.provide(BunServices.layer)
)

const run = (args: ReadonlyArray<string>) => Command.runWith(command(apps), { version: "test" })(args)

describe("admin bootstrap", () => {
  it.effect(
    "makes one super admin per app and returns its token; a second bootstrap fails and --rotate replaces it",
    () =>
      inFolder(() =>
        Effect.gen(function* () {
          const first = yield* bootstrapToken(apps, "notes", false)
          const again = yield* bootstrapToken(apps, "notes", false).pipe(Effect.flip)
          const rotated = yield* bootstrapToken(apps, "notes", true)

          assert.isAtLeast(first.length, 32)
          assert.strictEqual(again._tag, "SuperAdminExists")
          assert.notStrictEqual(rotated, first)
        })
      )
  )

  it.effect("an app without users is refused with the names that have them", () =>
    inFolder(() =>
      Effect.gen(function* () {
        const refused = yield* bootstrapToken(apps, "rewards", false).pipe(Effect.flip)

        assert.strictEqual(refused.message, 'No app "rewards" with users here; use one of: notes')
      })
    )
  )

  it.effect("the command prints only the token on stdout, and a refusal goes to stderr and fails", () =>
    inFolder(() =>
      Effect.gen(function* () {
        yield* run(["admin", "bootstrap", "--app", "notes"])
        const printed = yield* TestConsole.logLines
        const failed = yield* reported(run(["admin", "bootstrap", "--app", "notes"])).pipe(Effect.flip)
        const errors = yield* TestConsole.errorLines

        assert.lengthOf(printed, 1)
        assert.match(String(printed[0]), /^\S{32,}$/)
        assert.strictEqual(failed._tag, "SuperAdminExists")
        assert.include(String(errors.at(-1)), "A super admin already exists")
      }).pipe(Effect.provide(TestConsole.layer))
    )
  )

  it.effect("a refusal that is not a tagged error is still reported in words", () =>
    Effect.gen(function* () {
      yield* reported(Effect.fail("plain")).pipe(Effect.flip)

      const errorLines = yield* TestConsole.errorLines
      assert.deepStrictEqual(errorLines, ["plain"])
    }).pipe(Effect.provide(TestConsole.layer))
  )
})
