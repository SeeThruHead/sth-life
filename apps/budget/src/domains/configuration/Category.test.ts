import { assert, describe, it } from "@effect/vitest"
import { Schema } from "effect"
import { Day } from "@sth-life/kernel/Day.ts"
import { dollars } from "../../kernel/Money.ts"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import {
  CategoryName,
  CategoryNameInput,
  GroupName,
  GroupNameInput,
  TargetDateInput,
  added,
  categoriesOf,
  groupOf,
  noted,
  renamed,
  targetDate,
  targeted,
  withGroup
} from "./Category.ts"

const category = (n: number) => ({
  id: CategoryId.make(`01900000-0000-7000-8000-00000000000${n}`),
  name: CategoryName.make(`C${n}`),
  hidden: false,
  note: "",
  target: null
})
const group = (n: number, categories: ReadonlyArray<ReturnType<typeof category>>) => ({
  id: CategoryGroupId.make(`01900000-0000-7000-8000-00000000010${n}`),
  name: GroupName.make(`G${n}`),
  hidden: false,
  categories
})

describe("Category", () => {
  it("a category or group name is trimmed, and must be there and short", () => {
    assert.strictEqual(Schema.decodeSync(CategoryNameInput)("  Groceries "), "Groceries")
    assert.isFalse(Schema.is(CategoryNameInput)(""))
    assert.throws(() => Schema.decodeSync(GroupNameInput)("   "))
    assert.throws(() => Schema.decodeSync(GroupNameInput)("x".repeat(51)))
  })

  it("a target's date must be picked", () => {
    assert.strictEqual(Schema.decodeSync(TargetDateInput)("2026-12-01"), "2026-12-01")
    assert.throws(() => Schema.decodeSync(TargetDateInput)(""), /Pick a date/)
  })

  it("only a yearly target has a date it's due by", () => {
    const date = Day.make("2026-12-01")
    assert.strictEqual(targetDate({ _tag: "Yearly", amount: dollars(600), date, next: "set_aside" }), date)
    assert.isNull(targetDate({ _tag: "Monthly", amount: dollars(600), dueDay: 0, next: "refill" }))
  })

  it("the categories of every group, in order", () => {
    const groups = [group(1, [category(1), category(2)]), group(2, [category(3)])]
    assert.deepStrictEqual(
      categoriesOf(groups).map((entry) => entry.name),
      ["C1", "C2", "C3"]
    )
    assert.deepStrictEqual(
      categoriesOf(renamed(groups, category(2).id, CategoryName.make("Two"))).map((entry) => entry.name),
      ["C1", "Two", "C3"]
    )
    assert.deepStrictEqual(
      added(groups, group(2, []).id, category(4)).map((entry) => entry.categories.length),
      [2, 2]
    )
    assert.deepStrictEqual(
      withGroup(groups, group(3, [])).map((entry) => entry.name),
      ["G1", "G2", "G3"]
    )
    const target = { _tag: "Custom" as const, amount: dollars(50), behavior: "balance" as const }
    assert.deepStrictEqual(categoriesOf(targeted(groups, category(3).id, target)).at(-1)?.target, target)
    assert.strictEqual(categoriesOf(noted(groups, category(1).id, "Costco run")).at(0)?.note, "Costco run")
    assert.strictEqual(groupOf(groups, category(3).id)?.name, "G2")
    assert.isUndefined(groupOf(groups, category(4).id))
  })
})
