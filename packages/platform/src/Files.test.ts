import { describe, expect, it } from "@effect/vitest"
import { BunServices } from "@effect/platform-bun"
import { Effect, Exit, FileSystem, PlatformError, Scope, Stream } from "effect"
import { limitedTo } from "./Files.ts"

type Attempt = readonly [
  string,
  (fs: FileSystem.FileSystem, outside: string) => Effect.Effect<unknown, PlatformError.PlatformError, Scope.Scope>
]

const attempts: ReadonlyArray<Attempt> = [
  ["access", (fs, outside) => fs.access(outside)],
  ["copy", (fs, outside) => fs.copy(outside, outside)],
  ["copyFile", (fs, outside) => fs.copyFile(outside, outside)],
  ["chmod", (fs, outside) => fs.chmod(outside, 0o600)],
  ["chown", (fs, outside) => fs.chown(outside, 0, 0)],
  ["glob", (fs) => fs.glob("../*")],
  ["link", (fs, outside) => fs.link(outside, outside)],
  ["lstat", (fs, outside) => fs.lstat(outside)],
  ["makeDirectory", (fs, outside) => fs.makeDirectory(outside)],
  ["makeTempDirectory", (fs, outside) => fs.makeTempDirectory({ directory: outside })],
  ["makeTempDirectoryScoped", (fs, outside) => fs.makeTempDirectoryScoped({ directory: outside })],
  ["makeTempFile", (fs, outside) => fs.makeTempFile({ directory: outside })],
  ["makeTempFileScoped", (fs, outside) => fs.makeTempFileScoped({ directory: outside })],
  ["open", (fs, outside) => fs.open(outside)],
  ["readDirectory", (fs, outside) => fs.readDirectory(outside)],
  ["readDirectoryEntries", (fs, outside) => fs.readDirectoryEntries(outside)],
  ["readFile", (fs, outside) => fs.readFile(outside)],
  ["readLink", (fs, outside) => fs.readLink(outside)],
  ["realPath", (fs, outside) => fs.realPath(outside)],
  ["remove", (fs, outside) => fs.remove(outside)],
  ["rename", (fs, outside) => fs.rename(outside, outside)],
  ["stat", (fs, outside) => fs.stat(outside)],
  ["symlink", (fs, outside) => fs.symlink(outside, outside)],
  ["truncate", (fs, outside) => fs.truncate(outside)],
  ["utimes", (fs, outside) => fs.utimes(outside, 0, 0)],
  ["watch", (fs, outside) => Stream.runDrain(fs.watch(outside))],
  ["writeFile", (fs, outside) => fs.writeFile(outside, new Uint8Array())]
]

const sandbox = Effect.gen(function* () {
  const real = yield* FileSystem.FileSystem
  const home = yield* real.makeTempDirectoryScoped()
  const client = yield* real.makeTempDirectoryScoped()

  return { real, home, client, fs: limitedTo(home, [client])(real) }
})

const run = <A, E>(effect: Effect.Effect<A, E, FileSystem.FileSystem | Scope.Scope>) =>
  effect.pipe(Effect.scoped, Effect.provide(BunServices.layer))

describe("an app's file system", () => {
  it.effect.each(attempts)("refuses %s outside the app's folders", ([method, attempt]) =>
    run(
      Effect.gen(function* () {
        const { fs, home } = yield* sandbox
        const exit = yield* Effect.exit(attempt(fs, `${home}/../elsewhere`))

        expect(Exit.isFailure(exit)).toBe(true)
        expect(JSON.stringify(exit)).toContain("PermissionDenied")
        expect(JSON.stringify(exit)).toContain(method)
      })
    )
  )

  it.effect("works inside its own folder and its client folder, and makes temporary files in its folder", () =>
    run(
      Effect.gen(function* () {
        const { fs, home, client, real } = yield* sandbox
        yield* real.writeFileString(`${client}/index.html`, "<p>hi</p>")
        yield* fs.writeFileString(`${home}/note.txt`, "kept")

        const note = yield* fs.readFileString(`${home}/note.txt`)
        expect(note).toBe("kept")
        const page = yield* fs.readFileString(`${client}/index.html`)
        expect(page).toBe("<p>hi</p>")
        const missingExists = yield* fs.exists(`${home}/missing`)
        expect(missingExists).toBe(false)
        expect((yield* fs.makeTempFile()).startsWith(home)).toBe(true)
        const textFiles = yield* fs.glob("*.txt")
        expect(textFiles).toEqual(["note.txt"])
        const htmlFiles = yield* fs.glob("*.html", { root: client })
        expect(htmlFiles).toEqual(["index.html"])
      })
    )
  )
})
