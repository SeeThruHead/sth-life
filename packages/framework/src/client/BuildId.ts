import { Option, Schema } from "effect"

const unstamped = "unstamped"

const unknownEntry = "unknown"

export const Commit = Schema.String.check(Schema.isPattern(/^(?:[0-9a-f]{40}|unstamped)$/)).pipe(Schema.brand("Commit"))

export type Commit = typeof Commit.Type

export const EntryName = Schema.String.check(Schema.isPattern(/^[^/?#]+$/)).pipe(Schema.brand("EntryName"))

export type EntryName = typeof EntryName.Type

export const BuildId = Schema.Struct({ commit: Commit, entry: EntryName })

export type BuildId = typeof BuildId.Type

const commitOf = (stamped: string | undefined): Commit =>
  Option.getOrElse(Schema.decodeUnknownOption(Commit)(stamped), () => Commit.make(unstamped))

const fileName = (src: string): string => src.replace(/[?#].*$/, "").replace(/^.*\//, "")

const entryOf = (src: string | undefined): EntryName =>
  Option.fromNullishOr(src).pipe(
    Option.map(fileName),
    Option.flatMap(Schema.decodeUnknownOption(EntryName)),
    Option.getOrElse(() => EntryName.make(unknownEntry))
  )

export const read = (page: {
  readonly stamped: string | undefined
  readonly entrySrc: string | undefined
}): BuildId => ({
  commit: commitOf(page.stamped),
  entry: entryOf(page.entrySrc)
})

const toJson = Schema.encodeSync(Schema.fromJsonString(Schema.String))

export const viteDefine = (commit: string | undefined): Readonly<Record<string, string>> => ({
  "import.meta.env.STH_LIFE_COMMIT": toJson(commitOf(commit))
})
