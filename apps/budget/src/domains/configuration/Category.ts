import { Schema } from "effect"
import * as Private from "@sth-life/framework/Private.ts"
import { Day } from "@sth-life/kernel/Day.ts"
import { CategoryGroupId, CategoryId } from "../../kernel/Ids.ts"
import { Milliunits } from "../../kernel/Money.ts"
import { Month } from "../../kernel/Month.ts"
import { MoneyInput } from "../../kernel/MoneyInput.ts"

const nameChecks = [
  Schema.isNonEmpty({ message: "Enter a name" }),
  Schema.isMaxLength(50, { message: "Use 50 characters or fewer" })
] as const

export const CategoryName = Schema.String.check(...nameChecks).pipe(Schema.brand("CategoryName"), Private.name)

export type CategoryName = typeof CategoryName.Type

export const CategoryNameInput = Schema.Trim.pipe(Schema.decodeTo(CategoryName))

export const GroupName = Schema.String.check(...nameChecks).pipe(Schema.brand("GroupName"), Private.name)

export type GroupName = typeof GroupName.Type

export const GroupNameInput = Schema.Trim.pipe(Schema.decodeTo(GroupName))

export const NextPeriod = Schema.Literals(["set_aside", "refill"])

export type NextPeriod = typeof NextPeriod.Type

export const CustomBehavior = Schema.Literals(["set_aside", "refill", "balance"])

export type CustomBehavior = typeof CustomBehavior.Type

export const Weekday = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 6 }))

export const DueDay = Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 31 }))

export const Target = Schema.Union([
  Schema.TaggedStruct("Weekly", { amount: Milliunits, weekday: Weekday, next: NextPeriod }),
  Schema.TaggedStruct("Monthly", { amount: Milliunits, dueDay: DueDay, next: NextPeriod }),
  Schema.TaggedStruct("Yearly", { amount: Milliunits, date: Day, next: NextPeriod }),
  Schema.TaggedStruct("Custom", { amount: Milliunits, behavior: CustomBehavior })
])

export type Target = typeof Target.Type

export type TargetKind = Target["_tag"]

export const TargetAmountInput = MoneyInput

export const TargetDateInput = Schema.Trim.pipe(
  Schema.decodeTo(
    Schema.String.check(
      Schema.isNonEmpty({ message: "Pick a date" }),
      Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/, { message: "Pick a date" })
    )
  ),
  Schema.decodeTo(Day)
)

export const targetDate = (target: Target): Day | null => (target._tag === "Yearly" ? target.date : null)

export const Category = Schema.Struct({
  id: CategoryId,
  name: CategoryName,
  hidden: Schema.Boolean,
  note: Schema.String,
  target: Schema.NullOr(Target),
  snoozed: Schema.optionalKey(Month)
})

export type Category = typeof Category.Type

type Targeted = { readonly target: Target | null; readonly snoozed?: Month }

export const targetIn = (category: Targeted, month: Month): Target | null =>
  category.snoozed === month ? null : category.target

export const neededIn = (category: Targeted, month: Month): Milliunits | null =>
  targetIn(category, month)?.amount ?? null

export const CategoryGroup = Schema.Struct({
  id: CategoryGroupId,
  name: GroupName,
  hidden: Schema.Boolean,
  categories: Schema.Array(Category)
})

export type CategoryGroup = typeof CategoryGroup.Type

export const categoriesOf = (groups: ReadonlyArray<CategoryGroup>): ReadonlyArray<Category> =>
  groups.flatMap((group) => group.categories)

type Hideable = { readonly hidden: boolean; readonly categories: ReadonlyArray<{ readonly hidden: boolean }> }

export const shownGroups = <G extends Hideable>(groups: ReadonlyArray<G>): ReadonlyArray<G> =>
  groups
    .filter((group) => !group.hidden)
    .map((group) => ({ ...group, categories: group.categories.filter((category) => !category.hidden) }))

export type HiddenCategory = { readonly id: CategoryId; readonly name: CategoryName; readonly group: GroupName }

export const hiddenCategories = (groups: ReadonlyArray<CategoryGroup>): ReadonlyArray<HiddenCategory> =>
  groups
    .filter((group) => !group.hidden)
    .flatMap((group) =>
      group.categories
        .filter((category) => category.hidden)
        .map((category) => ({ id: category.id, name: category.name, group: group.name }))
    )

const inEveryGroup = (
  groups: ReadonlyArray<CategoryGroup>,
  change: (category: Category) => Category
): ReadonlyArray<CategoryGroup> => groups.map((group) => ({ ...group, categories: group.categories.map(change) }))

export const renamed = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  name: CategoryName
): ReadonlyArray<CategoryGroup> =>
  inEveryGroup(groups, (category) => (category.id === categoryId ? { ...category, name } : category))

export const withCategoryHidden = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  hidden: boolean
): ReadonlyArray<CategoryGroup> =>
  inEveryGroup(groups, (category) => (category.id === categoryId ? { ...category, hidden } : category))

export const added = (
  groups: ReadonlyArray<CategoryGroup>,
  groupId: CategoryGroupId,
  category: Category
): ReadonlyArray<CategoryGroup> =>
  groups.map((group) => (group.id === groupId ? { ...group, categories: [...group.categories, category] } : group))

export const withGroup = (groups: ReadonlyArray<CategoryGroup>, group: CategoryGroup): ReadonlyArray<CategoryGroup> => [
  ...groups,
  group
]

const changing = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  change: (category: Category) => Category
): ReadonlyArray<CategoryGroup> =>
  inEveryGroup(groups, (category) => (category.id === categoryId ? change(category) : category))

export const targeted = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  target: Target | null
): ReadonlyArray<CategoryGroup> => changing(groups, categoryId, (category) => ({ ...category, target }))

const withoutSnooze = (category: Category): Category => ({
  id: category.id,
  name: category.name,
  hidden: category.hidden,
  note: category.note,
  target: category.target
})

export const snoozedFor = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  month: Month | null
): ReadonlyArray<CategoryGroup> =>
  changing(groups, categoryId, (category) =>
    month === null ? withoutSnooze(category) : { ...category, snoozed: month }
  )

export const noted = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  note: string
): ReadonlyArray<CategoryGroup> => changing(groups, categoryId, (category) => ({ ...category, note }))

export const groupOf = (groups: ReadonlyArray<CategoryGroup>, categoryId: CategoryId): CategoryGroup | undefined =>
  groups.find((group) => group.categories.some((category) => category.id === categoryId))

const placed = <A extends { readonly id: string }>(
  items: ReadonlyArray<A>,
  item: A,
  before: string | null
): ReadonlyArray<A> => {
  const rest = items.filter((entry) => entry.id !== item.id)
  const at = before === null ? -1 : rest.findIndex((entry) => entry.id === before)

  return at === -1 ? [...rest, item] : [...rest.slice(0, at), item, ...rest.slice(at)]
}

export const movedGroup = (
  groups: ReadonlyArray<CategoryGroup>,
  groupId: CategoryGroupId,
  before: CategoryGroupId | null
): ReadonlyArray<CategoryGroup> => {
  const group = groups.find((entry) => entry.id === groupId)

  return group === undefined ? groups : placed(groups, group, before)
}

export const movedCategory = (
  groups: ReadonlyArray<CategoryGroup>,
  categoryId: CategoryId,
  groupId: CategoryGroupId,
  before: CategoryId | null
): ReadonlyArray<CategoryGroup> => {
  const category = categoriesOf(groups).find((entry) => entry.id === categoryId)

  if (category === undefined) return groups

  return groups.map((group) => {
    const without = group.categories.filter((entry) => entry.id !== categoryId)

    return group.id === groupId
      ? { ...group, categories: placed(without, category, before) }
      : { ...group, categories: without }
  })
}

export class GroupNotFound extends Schema.TaggedError<GroupNotFound, { readonly brand: unique symbol }>()(
  "GroupNotFound",
  { groupId: CategoryGroupId }
) {
  override get message() {
    return "That category group doesn't exist"
  }
}

export class CategoryNotFound extends Schema.TaggedError<CategoryNotFound, { readonly brand: unique symbol }>()(
  "CategoryNotFound",
  { categoryId: CategoryId }
) {
  override get message() {
    return "That category doesn't exist"
  }
}

export const CategoryEntry = Schema.Struct({ id: CategoryId, name: CategoryName, hidden: Schema.Boolean })

export type CategoryEntry = typeof CategoryEntry.Type

export const GroupEntry = Schema.Struct({
  id: CategoryGroupId,
  name: GroupName,
  hidden: Schema.Boolean,
  categories: Schema.Array(CategoryEntry)
})

export type GroupEntry = typeof GroupEntry.Type
