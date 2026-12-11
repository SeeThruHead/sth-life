import { readFileSync } from "node:fs"
import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"

const Manifest = Schema.Struct({ dependencies: Schema.Record(Schema.String, Schema.String) })

const dependencies = Schema.decodeUnknownSync(Manifest)(JSON.parse(readFileSync("package.json", "utf8"))).dependencies

const dockerLines = readFileSync("../suite/Dockerfile", "utf8").split("\n")

describe("the production image", () => {
  it("copies every workspace package the server depends on", () => {
    const workspace = Object.entries(dependencies)
      .filter(([, version]) => version.startsWith("workspace:"))
      .map(([name]) => name.replace("@sth-life/", "").replace(/^(.+)-(domain|server|ui)$/, "$1/$2"))

    const missing = workspace.flatMap((folder) =>
      [
        `COPY packages/${folder}/package.json packages/${folder}/`,
        `COPY packages/${folder}/src packages/${folder}/src`
      ].filter((line) => !dockerLines.includes(line))
    )

    assert.isNotEmpty(workspace)
    assert.deepStrictEqual(missing, [])
  })
})
