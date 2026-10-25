import { describe, expect, it } from "vitest"
import { counted, slotLabels } from "./wording.ts"

describe("wording", () => {
  it("a count reads one or many, with an irregular plural when given", () => {
    expect(counted(1, "habit")).toBe("1 habit")
    expect(counted(0, "habit")).toBe("0 habits")
    expect(counted(2, "day")).toBe("2 days")
    expect(counted(1, "category", "categories")).toBe("1 category")
    expect(counted(3, "category", "categories")).toBe("3 categories")
    expect(slotLabels.anytime).toBe("Any time")
  })
})
