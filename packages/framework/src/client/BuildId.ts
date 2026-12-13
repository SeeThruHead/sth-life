import { Option, Schema } from "effect"

const unstamped = "unstamped"

const unknownEntry = "unknown"

export const commitMetaName = "sth-life-commit"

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

export type CommitMeta = {
  readonly tag: "meta"
  readonly attrs: { readonly name: string; readonly content: Commit }
  readonly injectTo: "head"
}

export const stampCommit = (commit: string | undefined) => ({
  name: "sth-life-stamp-commit",
  transformIndexHtml: (): ReadonlyArray<CommitMeta> => [
    { tag: "meta", attrs: { name: commitMetaName, content: commitOf(commit) }, injectTo: "head" }
  ]
})
