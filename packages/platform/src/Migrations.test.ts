import { describe, expect, it } from "@effect/vitest"
import { problems, withPlatform } from "./Migrations.ts"

describe("migration ids", () => {
  it("are fine when every migration is listed, in the order added, each later than the last", () => {
    expect(problems(["0001_a", "0002_b"], ["0001_a", "0002_b"])).toEqual([])
  })

  it("report a shared number, a migration added with an older number, and a list out of step", () => {
    expect(
      problems(["0001_a", "0001_b", "0003_c", "0002_d"], ["0001_a", "0001_b", "0003_c", "0002_d", "0004_gone"])
    ).toEqual([
      "0001_b shares its number with another migration",
      "0001_b is not later than every migration listed before it; give it a number later than every existing one",
      "0002_d is not later than every migration listed before it; give it a number later than every existing one",
      "0004_gone is listed in lint/migrations.json but no longer exists"
    ])
    expect(problems(["0001_a", "0002_new"], ["0001_a"])).toEqual([
      "0002_new is missing from lint/migrations.json; append it"
    ])
  })

  it("include the platform's own tables", () => {
    expect(Object.keys(withPlatform({}))).toEqual(["2026102701_framework_setup", "2026102801_framework_identity"])
  })
})
