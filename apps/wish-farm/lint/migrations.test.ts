import { readFileSync } from "node:fs"
import { describe, expect, it } from "@effect/vitest"
import { Schema } from "effect"
import { problems, withPlatform } from "@sth-life/platform/Migrations.ts"
import { migrations } from "../src/app/migrations.ts"

const known = Schema.decodeUnknownSync(Schema.Array(Schema.String))(
  JSON.parse(readFileSync("lint/migrations.json", "utf8"))
)

describe("migrations", () => {
  it("are all listed in lint/migrations.json in the order they were added, each numbered later than the last", () => {
    expect(problems(Object.keys(withPlatform(migrations)), known)).toEqual([])
  })
})
