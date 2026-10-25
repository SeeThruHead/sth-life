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
  added,
  categoriesOf,
  renamed,
  targetDate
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
  })
})
