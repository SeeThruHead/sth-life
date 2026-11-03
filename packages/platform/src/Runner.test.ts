import { describe, expect, it } from "@effect/vitest"
import { BunCrypto, BunServices } from "@effect/platform-bun"
import { Config, ConfigProvider, DateTime, Effect, Exit, FileSystem, Layer, Option, Ref, Schedule, Scope } from "effect"
import { SecureRandom } from "effect/crypto"
import { FetchHttpClient, HttpClient, HttpClientResponse, HttpRouter, HttpServerResponse } from "effect/http"
import * as App from "./App.ts"
import { freePort } from "./App.testing.ts"
import * as Runner from "./Runner.ts"

const setting = (name: string, fallback: string) =>
  Effect.map(Config.String(name).pipe(Config.withDefault(fallback)), HttpServerResponse.text).pipe(Effect.orDie)

const greeter = <E = never>(name: string, before: Layer.Layer<never, E> = Layer.empty) =>
  App.make({
    name,
    version: "1.0.0",
    migrations: {},
    layer: HttpRouter.serve(
      Layer.mergeAll(
        HttpRouter.add("GET", "/greeting", setting("GREETING", "hello")),
        HttpRouter.add("GET", "/admins", setting("SUITE_ADMINS", "none")),
        HttpRouter.add("GET", "/peers", setting("SUITE_PEERS", "none")),
        HttpRouter.add("GET", "/key", setting("SUITE_INTERNAL_KEY", "none")),
        HttpRouter.add(
          "GET",
          "/now",
          Effect.map(DateTime.now, (now) => HttpServerResponse.text(DateTime.formatIso(now)))
        )
      ),
      { disableLogger: true }
    ).pipe(Layer.provide(before))
  })

const startOutcomes = [Effect.fail("bad config"), Effect.die("crashed")] as const

const failsTwice = (starts: Ref.Ref<number>) =>
  Layer.effectDiscard(
    Effect.flatMap(
      Ref.getAndUpdate(starts, (count) => count + 1),
      (count) => startOutcomes[count] ?? Effect.void
    )
  )

const fetchWhenUp = (port: number, path: string) =>
  HttpClient.get(`http://127.0.0.1:${port}${path}`).pipe(
    Effect.flatMap(HttpClientResponse.filterStatusOk),
    Effect.flatMap((response) => response.text),
    Effect.retry({ schedule: Schedule.spaced("20 millis"), times: 250 })
  )

const quick = { restartAfter: "10 millis", restartAtMost: "50 millis" } as const

const strangerOn = (port: number) =>
  Effect.acquireRelease(
    Effect.sync(() => Bun.serve({ port, hostname: "0.0.0.0", fetch: () => new Response("", { status: 404 }) })),
    (server) => Effect.promise(() => server.stop(true))
  )

const withServices = <A, E>(
  effect: Effect.Effect<A, E, FileSystem.FileSystem | HttpClient.HttpClient | Scope.Scope | SecureRandom.SecureRandom>
) => effect.pipe(Effect.scoped, Effect.provide([BunServices.layer, BunCrypto.layer, FetchHttpClient.layer]))

const tenYears = 10 * 365 * 86_400_000

const yearsAhead = (shown: string) =>
  Effect.map(DateTime.now, (now) =>
    Math.round((DateTime.toEpochMillis(DateTime.makeUnsafe(shown)) - DateTime.toEpochMillis(now)) / (365 * 86_400_000))
  )

describe("the runner", () => {
  it.live("gives every app the suite's travelled clock when time travel is on, and the real one when it's off", () =>
    withServices(
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const travelling = yield* fs.makeTempDirectoryScoped()
        const real = yield* fs.makeTempDirectoryScoped()
        yield* fs.writeFileString(`${travelling}/time-travel.json`, JSON.stringify({ offsetMillis: tenYears }))
        yield* fs.writeFileString(`${real}/time-travel.json`, JSON.stringify({ offsetMillis: tenYears }))
        const first = yield* freePort
        const second = yield* freePort
        const untouched = yield* freePort
        yield* Effect.forkScoped(
          Runner.run([Runner.app(greeter("first"), first), Runner.app(greeter("second"), second)], {
            root: travelling,
            collector: Option.none(),
            internalKey: Option.none(),
            timeTravel: true,
            ...quick
          })
        )
        yield* Effect.forkScoped(
          Runner.run([Runner.app(greeter("untouched"), untouched)], {
            root: real,
            collector: Option.none(),
            internalKey: Option.none(),
            ...quick
          })
        )

        expect(yield* Effect.flatMap(fetchWhenUp(first, "/now"), yearsAhead)).toBe(10)
        expect(yield* Effect.flatMap(fetchWhenUp(second, "/now"), yearsAhead)).toBe(10)
        expect(yield* Effect.flatMap(fetchWhenUp(untouched, "/now"), yearsAhead)).toBeCloseTo(0)
      })
    )
  )

  it.live(
    "runs every app on its own port, each reading only its own prefixed variables over its defaults, and gives them all one internal key and each other's addresses",
    () =>
      withServices(
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem
          const root = yield* fs.makeTempDirectoryScoped()
          const english = yield* freePort
          const french = yield* freePort
          const welsh = yield* freePort
          yield* Effect.forkScoped(
            Runner.run(
              [
                Runner.app(greeter("english"), english),
                Runner.app(greeter("french"), french, { GREETING: "hi" }),
                Runner.app(greeter("welsh"), welsh, { GREETING: "shwmae" })
              ],
              { root, collector: Option.none(), internalKey: Option.none(), ...quick }
            ).pipe(
              Effect.provide(
                ConfigProvider.layer(
                  ConfigProvider.fromEnv({ env: { FRENCH_GREETING: "bonjour", GREETING: "not for any app" } })
                )
              )
            )
          )

          expect(yield* fetchWhenUp(english, "/greeting")).toBe("hello")
          expect(yield* fetchWhenUp(french, "/greeting")).toBe("bonjour")
          expect(yield* fetchWhenUp(welsh, "/greeting")).toBe("shwmae")
          expect(yield* fetchWhenUp(english, "/admins")).toBe("none")
          const key = yield* fetchWhenUp(english, "/key")
          expect(key).toHaveLength(43)
          expect(yield* fetchWhenUp(french, "/key")).toBe(key)
          expect(yield* fetchWhenUp(welsh, "/peers")).toBe(
            `english=http://127.0.0.1:${english},french=http://127.0.0.1:${french},welsh=http://127.0.0.1:${welsh}`
          )
          expect(yield* fs.exists(`${root}/english/english.db`)).toBe(true)
          expect(yield* fs.exists(`${root}/french/french.db`)).toBe(true)
        })
      )
  )

  it.live("waits for its own app when another server held the port first and answered for it", () =>
    withServices(
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const root = yield* fs.makeTempDirectoryScoped()
        const port = yield* freePort
        const stranger = yield* Scope.make()
        yield* Effect.addFinalizer(() => Scope.close(stranger, Exit.void))
        yield* Scope.provide(strangerOn(port), stranger)
        yield* Effect.forkScoped(
          Runner.run([Runner.app(greeter("english"), port)], {
            root,
            collector: Option.none(),
            internalKey: Option.none(),
            ...quick
          })
        )
        yield* Effect.forkScoped(Effect.delay(Scope.close(stranger, Exit.void), "200 millis"))

        expect(yield* fetchWhenUp(port, "/greeting")).toBe("hello")
      })
    )
  )

  it.live("restarts an app that fails to start or crashes, while the others keep serving", () =>
    withServices(
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const root = yield* fs.makeTempDirectoryScoped()
        const starts = yield* Ref.make(0)
        const steady = yield* freePort
        const flaky = yield* freePort
        yield* Effect.forkScoped(
          Runner.run([Runner.app(greeter("steady"), steady), Runner.app(greeter("flaky", failsTwice(starts)), flaky)], {
            root,
            collector: Option.none(),
            internalKey: Option.none(),
            ...quick
          })
        )

        expect(yield* fetchWhenUp(steady, "/greeting")).toBe("hello")
        expect(yield* fetchWhenUp(flaky, "/greeting")).toBe("hello")
        expect(yield* Ref.get(starts)).toBe(3)
      })
    )
  )

  it("takes each app's prefix from its name", () => {
    expect(Runner.prefixOf("habits")).toBe("HABITS")
    expect(Runner.prefixOf("wish-farm")).toBe("WISH_FARM")
  })

  it("runs only the apps the environment names, or all of them when it names none", () => {
    const entries = [Runner.app(greeter("one"), 1), Runner.app(greeter("two"), 2)]

    expect(Runner.enabled(entries, ["two"]).map((entry) => entry.name)).toEqual(["two"])
    expect(Runner.enabled(entries, []).map((entry) => entry.name)).toEqual(["one", "two"])
  })

  it.live(
    "from the environment, reads which apps to run, the data folder, the collector, the suite's admins and a fixed internal key",
    () =>
      withServices(
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem
          const root = yield* fs.makeTempDirectoryScoped()
          const one = yield* freePort
          const two = yield* freePort
          yield* Effect.forkScoped(
            Runner.fromEnvironment([Runner.app(greeter("one"), one), Runner.app(greeter("two"), two)]).pipe(
              Effect.provide(
                ConfigProvider.layer(
                  ConfigProvider.fromUnknown({
                    APPS: " two ,",
                    DATA_DIR: root,
                    ADMINS: "pocket-id:f00d",
                    SUITE_INTERNAL_KEY: "kept-across-containers"
                  })
                )
              )
            )
          )

          expect(yield* fetchWhenUp(two, "/greeting")).toBe("hello")
          expect(yield* fetchWhenUp(two, "/admins")).toBe("pocket-id:f00d")
          expect(yield* fetchWhenUp(two, "/key")).toBe("kept-across-containers")
          expect(yield* fetchWhenUp(two, "/peers")).toBe(`two=http://127.0.0.1:${two}`)
          expect(yield* fs.exists(`${root}/two`)).toBe(true)
          expect(yield* fs.exists(`${root}/one`)).toBe(false)
        })
      )
  )
})
