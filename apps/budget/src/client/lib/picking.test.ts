import { describe, expect, it } from "vitest"
import { searched } from "./picking.ts"

const item = (value: string, label: string) => ({ value, label, available: "$1.00", overspent: false })

const groups = [
  { group: "Home", items: [item("rent", "Rent"), item("hydro", "Hydro")] },
  { group: "Everyday", items: [item("groceries", "Groceries")] }
]

describe("searching a picker", () => {
  it("puts the current choice first under Selected when nothing is typed", () => {
    expect(searched(groups, "", "hydro").map((group) => group.group)).toEqual(["Selected", "Home", "Everyday"])
    expect(searched(groups, "", "").map((group) => group.group)).toEqual(["Home", "Everyday"])
  })

  it("keeps a whole group whose name matches, narrows the others and drops empty ones", () => {
    expect(searched(groups, "home", "hydro")).toEqual([groups[0]])
    expect(searched(groups, " GRO ", "")).toEqual([{ group: "Everyday", items: [item("groceries", "Groceries")] }])
  })
})
