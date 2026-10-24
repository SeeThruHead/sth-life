import { migrations as framework } from "@sth-life/framework/migrations.ts"
import type { Migrations } from "@sth-life/framework/Database.ts"

export const withPlatform = (migrations: Migrations): Migrations => ({ ...framework, ...migrations })

const numberOf = (id: string): number => Number(id.split("_")[0])

const duplicates = (ids: ReadonlyArray<string>): ReadonlyArray<string> =>
  ids.filter((id, index) => ids.findIndex((other) => numberOf(other) === numberOf(id)) !== index)

const outOfOrder = (known: ReadonlyArray<string>): ReadonlyArray<string> =>
  known.filter((id, index) => numberOf(id) <= Math.max(...known.slice(0, index).map(numberOf)))

export const problems = (ids: ReadonlyArray<string>, known: ReadonlyArray<string>): ReadonlyArray<string> => [
  ...duplicates(ids).map((id) => `${id} shares its number with another migration`),
  ...outOfOrder(known).map(
    (id) => `${id} is not later than every migration listed before it; give it a number later than every existing one`
  ),
  ...ids.filter((id) => !known.includes(id)).map((id) => `${id} is missing from lint/migrations.json; append it`),
  ...known.filter((id) => !ids.includes(id)).map((id) => `${id} is listed in lint/migrations.json but no longer exists`)
]
