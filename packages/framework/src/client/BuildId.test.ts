import { assert, describe, it } from "@effect/vitest"
import { Commit, commitMetaName, read, stampCommit } from "./BuildId.ts"
import type { CommitMeta } from "./BuildId.ts"

const commit = "0123456789abcdef0123456789abcdef01234567"

const metaFor = (stamped: string | undefined) => stampCommit(stamped).transformIndexHtml()

const metaTag = (content: string): ReadonlyArray<CommitMeta> => [
  { tag: "meta", attrs: { name: commitMetaName, content: Commit.make(content) }, injectTo: "head" }
]

describe("the build id", () => {
  it("is the commit CI stamped and the hashed entry file the page loaded", () => {
    assert.deepStrictEqual(read({ stamped: commit, entrySrc: "/assets/index-B3x9_aQ1.js?v=2#top" }), {
      commit,
      entry: "index-B3x9_aQ1.js"
    })
  })

  it("says unstamped when the build had no commit, and unknown when no entry script was found", () => {
    assert.deepStrictEqual(read({ stamped: undefined, entrySrc: undefined }), {
      commit: "unstamped",
      entry: "unknown"
    })
    assert.deepStrictEqual(read({ stamped: "not a commit", entrySrc: "/assets/" }), {
      commit: "unstamped",
      entry: "unknown"
    })
  })

  it("goes into index.html as a meta tag, outside the hashed bundles, so a new commit alone keeps every asset name", () => {
    assert.deepStrictEqual(metaFor(commit), metaTag(commit))
    assert.deepStrictEqual(metaFor(undefined), metaTag("unstamped"))
    assert.deepStrictEqual(metaFor("main"), metaTag("unstamped"))
  })
})
