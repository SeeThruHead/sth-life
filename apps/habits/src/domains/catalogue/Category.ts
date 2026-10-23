import { CategoryId } from "../../kernel/Ids.ts"
import { Schema } from "effect"
import { Hue } from "./Hue.ts"
import { Name } from "./Name.ts"

export const CategoryName = Name.pipe(Schema.brand("CategoryName"))

export type CategoryName = typeof CategoryName.Type

export const CategoryNameInput = Schema.Trim.pipe(Schema.decodeTo(CategoryName))

export const CategoryChoice = Schema.String.check(
  Schema.isNonEmpty({ message: "Choose a category, or add one first" })
).pipe(Schema.decodeTo(CategoryId))

export const CategoryFields = Schema.Struct({ name: CategoryName, hue: Hue })

export type CategoryFields = typeof CategoryFields.Type

export const Category = Schema.Struct({ id: CategoryId, ...CategoryFields.fields })

export type Category = typeof Category.Type

export class CategoryNotFound extends Schema.TaggedError<CategoryNotFound, { readonly brand: unique symbol }>()(
  "CategoryNotFound",
  { categoryId: CategoryId }
) {
  override get message() {
    return "That category doesn't exist"
  }
}
