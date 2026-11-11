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

        const firstYears = yield* Effect.flatMap(fetchWhenUp(first, "/now"), yearsAhead)
        expect(firstYears).toBe(10)
        const secondYears = yield* Effect.flatMap(fetchWhenUp(second, "/now"), yearsAhead)
        expect(secondYears).toBe(10)
        const untouchedYears = yield* Effect.flatMap(fetchWhenUp(untouched, "/now"), yearsAhead)
        expect(untouchedYears).toBeCloseTo(0)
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

          const englishGreeting = yield* fetchWhenUp(english, "/greeting")
          expect(englishGreeting).toBe("hello")
          const frenchGreeting = yield* fetchWhenUp(french, "/greeting")
          expect(frenchGreeting).toBe("bonjour")
          const welshGreeting = yield* fetchWhenUp(welsh, "/greeting")
          expect(welshGreeting).toBe("shwmae")
          const englishAdmins = yield* fetchWhenUp(english, "/admins")
          expect(englishAdmins).toBe("none")
          const key = yield* fetchWhenUp(english, "/key")
          expect(key).toHaveLength(43)
          const frenchKey = yield* fetchWhenUp(french, "/key")
          expect(frenchKey).toBe(key)
          const welshPeers = yield* fetchWhenUp(welsh, "/peers")
          expect(welshPeers).toBe(
            `english=http://127.0.0.1:${english},french=http://127.0.0.1:${french},welsh=http://127.0.0.1:${welsh}`
          )
          const englishDatabase = yield* fs.exists(`${root}/english/english.db`)
          expect(englishDatabase).toBe(true)
          const frenchDatabase = yield* fs.exists(`${root}/french/french.db`)
          expect(frenchDatabase).toBe(true)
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

        const greeting = yield* fetchWhenUp(port, "/greeting")
        expect(greeting).toBe("hello")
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

        const steadyGreeting = yield* fetchWhenUp(steady, "/greeting")
        expect(steadyGreeting).toBe("hello")
        const flakyGreeting = yield* fetchWhenUp(flaky, "/greeting")
        expect(flakyGreeting).toBe("hello")
        const startCount = yield* Ref.get(starts)
        expect(startCount).toBe(3)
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

          const greeting = yield* fetchWhenUp(two, "/greeting")
          expect(greeting).toBe("hello")
          const admins = yield* fetchWhenUp(two, "/admins")
          expect(admins).toBe("pocket-id:f00d")
          const sharedKey = yield* fetchWhenUp(two, "/key")
          expect(sharedKey).toBe("kept-across-containers")
          const peers = yield* fetchWhenUp(two, "/peers")
          expect(peers).toBe(`two=http://127.0.0.1:${two}`)
          const twoFolder = yield* fs.exists(`${root}/two`)
          expect(twoFolder).toBe(true)
          const oneFolder = yield* fs.exists(`${root}/one`)
          expect(oneFolder).toBe(false)
        })
      )
  )
})
