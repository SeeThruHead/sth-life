import { Context, Effect, Layer, Schema } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import type { HttpClientError } from "effect/http"

const base = "https://api.ynab.com/v1"

export const Plan = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  last_modified_on: Schema.NullOr(Schema.String)
})
export type Plan = typeof Plan.Type

export const Category = Schema.Struct({
  id: Schema.String,
  category_group_id: Schema.String,
  name: Schema.String,
  hidden: Schema.Boolean,
  deleted: Schema.Boolean,
  budgeted: Schema.Int,
  balance: Schema.Int,
  goal_type: Schema.NullOr(Schema.String),
  goal_target: Schema.NullOr(Schema.Int),
  goal_cadence: Schema.NullOr(Schema.Int),
  goal_cadence_frequency: Schema.NullOr(Schema.Int),
  goal_day: Schema.NullOr(Schema.Int),
  goal_target_month: Schema.NullOr(Schema.String)
})
export type Category = typeof Category.Type

export const CategoryGroup = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  hidden: Schema.Boolean,
  deleted: Schema.Boolean,
  categories: Schema.Array(Category)
})
export type CategoryGroup = typeof CategoryGroup.Type

export const Account = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  type: Schema.String,
  on_budget: Schema.Boolean,
  closed: Schema.Boolean,
  deleted: Schema.Boolean,
  balance: Schema.Int
})
export type Account = typeof Account.Type

export const Month = Schema.Struct({ month: Schema.String, to_be_budgeted: Schema.Int })
export type Month = typeof Month.Type

export const MonthCategory = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  budgeted: Schema.Int,
  activity: Schema.Int,
  balance: Schema.Int,
  deleted: Schema.Boolean
})
export type MonthCategory = typeof MonthCategory.Type

export const MonthDetail = Schema.Struct({ ...Month.fields, categories: Schema.Array(MonthCategory) })
export type MonthDetail = typeof MonthDetail.Type

export const ScheduledTransaction = Schema.Struct({
  id: Schema.String,
  date_first: Schema.String,
  date_next: Schema.String,
  frequency: Schema.String,
  amount: Schema.Int,
  memo: Schema.NullOr(Schema.String),
  account_id: Schema.String,
  payee_name: Schema.NullOr(Schema.String),
  category_id: Schema.NullOr(Schema.String),
  category_name: Schema.NullOr(Schema.String),
  deleted: Schema.Boolean
})
export type ScheduledTransaction = typeof ScheduledTransaction.Type

const Refusal = Schema.Struct({ error: Schema.Struct({ detail: Schema.String }) })

export class YnabError extends Schema.TaggedError<YnabError, { readonly brand: unique symbol }>()("YnabError", {
  status: Schema.Int,
  detail: Schema.String
}) {
  override get message() {
    return `YNAB refused the request (${this.status}): ${this.detail}`
  }
}

const data = <S extends Schema.Top>(schema: S) => Schema.Struct({ data: schema })

const PlansBody = data(Schema.Struct({ plans: Schema.Array(Plan) }))
const CategoriesBody = data(Schema.Struct({ category_groups: Schema.Array(CategoryGroup) }))
const AccountsBody = data(Schema.Struct({ accounts: Schema.Array(Account) }))
const MonthBody = data(Schema.Struct({ month: Month }))
const MonthDetailBody = data(Schema.Struct({ month: MonthDetail }))
const ScheduledBody = data(Schema.Struct({ scheduled_transactions: Schema.Array(ScheduledTransaction) }))

const unreadable = (error: Schema.SchemaError) => new YnabError({ status: 200, detail: error.message })

const refused = (response: HttpClientResponse.HttpClientResponse): Effect.Effect<never, YnabError> =>
  HttpClientResponse.schemaBodyJson(Refusal)(response).pipe(
    Effect.map((body) => body.error.detail),
    Effect.orElseSucceed(() => "No reason given"),
    Effect.flatMap((detail) => Effect.fail(new YnabError({ status: response.status, detail })))
  )

const unreachable = (error: HttpClientError.HttpClientError) => new YnabError({ status: 0, detail: error.message })

const content = (response: HttpClientResponse.HttpClientResponse): Effect.Effect<unknown, YnabError> =>
  response.status === 200 ? response.json.pipe(Effect.mapError(unreachable)) : refused(response)

export class YnabClient extends Context.Service<
  YnabClient,
  {
    plans(token: string): Effect.Effect<ReadonlyArray<Plan>, YnabError>
    categories(token: string, planId: string): Effect.Effect<ReadonlyArray<CategoryGroup>, YnabError>
    accounts(token: string, planId: string): Effect.Effect<ReadonlyArray<Account>, YnabError>
    currentMonth(token: string, planId: string): Effect.Effect<Month, YnabError>
    month(token: string, planId: string, month: string): Effect.Effect<MonthDetail, YnabError>
    scheduledTransactions(token: string, planId: string): Effect.Effect<ReadonlyArray<ScheduledTransaction>, YnabError>
  }
>()("@sth-life/ynab/YnabClient") {
  static readonly layer: Layer.Layer<YnabClient, never, HttpClient.HttpClient> = Layer.effect(
    YnabClient,
    Effect.gen(function* () {
      const http = yield* HttpClient.HttpClient

      const json = (token: string, path: string): Effect.Effect<unknown, YnabError> =>
        http
          .execute(HttpClientRequest.get(`${base}${path}`).pipe(HttpClientRequest.bearerToken(token)))
          .pipe(Effect.mapError(unreachable), Effect.flatMap(content))

      return YnabClient.of({
        plans: Effect.fn("YnabClient.plans")(function* (token: string) {
          const body = yield* json(token, "/plans")

          return (yield* Schema.decodeUnknownEffect(PlansBody)(body).pipe(Effect.mapError(unreadable))).data.plans
        }),
        categories: Effect.fn("YnabClient.categories")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/categories`)

          return (yield* Schema.decodeUnknownEffect(CategoriesBody)(body).pipe(Effect.mapError(unreadable))).data
            .category_groups
        }),
        accounts: Effect.fn("YnabClient.accounts")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/accounts`)

          return (yield* Schema.decodeUnknownEffect(AccountsBody)(body).pipe(Effect.mapError(unreadable))).data.accounts
        }),
        currentMonth: Effect.fn("YnabClient.currentMonth")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/months/current`)

          return (yield* Schema.decodeUnknownEffect(MonthBody)(body).pipe(Effect.mapError(unreadable))).data.month
        }),
        month: Effect.fn("YnabClient.month")(function* (token: string, planId: string, month: string) {
          const body = yield* json(token, `/plans/${planId}/months/${month}`)

          return (yield* Schema.decodeUnknownEffect(MonthDetailBody)(body).pipe(Effect.mapError(unreadable))).data.month
        }),
        scheduledTransactions: Effect.fn("YnabClient.scheduledTransactions")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/scheduled_transactions`)

          return (yield* Schema.decodeUnknownEffect(ScheduledBody)(body).pipe(Effect.mapError(unreadable))).data
            .scheduled_transactions
        })
      })
    })
  )
}
