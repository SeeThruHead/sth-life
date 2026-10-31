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
  hiddenCategories,
  withCategoryHidden,
  movedCategory,
  movedGroup,
  noted,
  renamed,
  shownGroups,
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

const names = (moved: ReadonlyArray<{ readonly name: string }>) => moved.map((entry) => entry.name)

const layout = (moved: ReadonlyArray<{ readonly categories: ReadonlyArray<{ readonly name: string }> }>) =>
  moved.map((entry) => entry.categories.map((item) => item.name))

describe("Category", () => {
  it("a category or group name is trimmed, and must be there and short", () => {
    assert.strictEqual(Schema.decodeSync(CategoryNameInput)("  Groceries "), "Groceries")
    assert.isFalse(Schema.is(CategoryNameInput)(""))
    assert.throws(() => Schema.decodeSync(GroupNameInput)("   "))
    assert.throws(() => Schema.decodeSync(GroupNameInput)("x".repeat(51)))
  })

  it("a hidden category leaves the shown groups and is listed with its group, unless its whole group is hidden", () => {
    const groups = withCategoryHidden(
      [group(1, [category(1), category(2)]), { ...group(2, [category(3)]), hidden: true }],
      category(2).id,
      true
    )

    assert.deepStrictEqual(layout(shownGroups(groups)), [["C1"]])
    assert.deepStrictEqual(hiddenCategories(groups), [
      { id: category(2).id, name: category(2).name, group: GroupName.make("G1") }
    ])
    assert.deepStrictEqual(hiddenCategories(withCategoryHidden(groups, category(2).id, false)), [])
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

  it("a group moves before another group, or to the end", () => {
    const groups = [group(1, []), group(2, []), group(3, [])]
    assert.deepStrictEqual(names(movedGroup(groups, group(3, []).id, group(1, []).id)), ["G3", "G1", "G2"])
    assert.deepStrictEqual(names(movedGroup(groups, group(1, []).id, null)), ["G2", "G3", "G1"])
    assert.deepStrictEqual(names(movedGroup(groups, group(1, []).id, group(9, []).id)), ["G2", "G3", "G1"])
    assert.strictEqual(movedGroup(groups, group(9, []).id, null), groups)
  })

  it("a category moves before another category in any group, or to the end of a group", () => {
    const groups = [group(1, [category(1), category(2)]), group(2, [category(3)])]
    assert.deepStrictEqual(layout(movedCategory(groups, category(2).id, group(1, []).id, category(1).id)), [
      ["C2", "C1"],
      ["C3"]
    ])
    assert.deepStrictEqual(layout(movedCategory(groups, category(1).id, group(2, []).id, null)), [["C2"], ["C3", "C1"]])
    assert.strictEqual(movedCategory(groups, category(9).id, group(2, []).id, null), groups)
  })
})
