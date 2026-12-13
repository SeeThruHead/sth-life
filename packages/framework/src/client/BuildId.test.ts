import { assert, describe, it } from "@effect/vitest"
import { read, viteDefine } from "./BuildId.ts"

const commit = "0123456789abcdef0123456789abcdef01234567"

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

  it("goes into the bundle as a Vite define the client reads back from import.meta.env", () => {
    assert.deepStrictEqual(viteDefine(commit), { "import.meta.env.STH_LIFE_COMMIT": `"${commit}"` })
    assert.deepStrictEqual(viteDefine(undefined), { "import.meta.env.STH_LIFE_COMMIT": `"unstamped"` })
    assert.deepStrictEqual(viteDefine("main"), { "import.meta.env.STH_LIFE_COMMIT": `"unstamped"` })
  })
})
