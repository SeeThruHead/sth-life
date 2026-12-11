import { Context, Effect, Layer, Option, Schema } from "effect"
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
  goal_target_month: Schema.NullOr(Schema.String),
  goal_target_date: Schema.optionalKey(Schema.NullOr(Schema.String)),
  goal_needs_whole_amount: Schema.optionalKey(Schema.NullOr(Schema.Boolean)),
  goal_snoozed_at: Schema.optionalKey(Schema.NullOr(Schema.String)),
  note: Schema.optionalKey(Schema.NullOr(Schema.String))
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
  balance: Schema.Int,
  cleared_balance: Schema.optionalKey(Schema.Int),
  note: Schema.optionalKey(Schema.NullOr(Schema.String)),
  transfer_payee_id: Schema.optionalKey(Schema.NullOr(Schema.String))
})

export type Account = typeof Account.Type

export const Month = Schema.Struct({ month: Schema.String, to_be_budgeted: Schema.Int })

export type Month = typeof Month.Type

export const MonthSummary = Schema.Struct({
  month: Schema.String,
  budgeted: Schema.Int,
  to_be_budgeted: Schema.Int,
  deleted: Schema.Boolean
})

export type MonthSummary = typeof MonthSummary.Type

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
  payee_id: Schema.optionalKey(Schema.NullOr(Schema.String)),
  payee_name: Schema.NullOr(Schema.String),
  category_id: Schema.NullOr(Schema.String),
  category_name: Schema.NullOr(Schema.String),
  transfer_account_id: Schema.optionalKey(Schema.NullOr(Schema.String)),
  flag_color: Schema.optionalKey(Schema.NullOr(Schema.String)),
  deleted: Schema.Boolean
})

export type ScheduledTransaction = typeof ScheduledTransaction.Type

export const SubTransaction = Schema.Struct({
  id: Schema.String,
  transaction_id: Schema.String,
  amount: Schema.Int,
  memo: Schema.NullOr(Schema.String),
  category_id: Schema.NullOr(Schema.String),
  payee_id: Schema.optionalKey(Schema.NullOr(Schema.String)),
  transfer_account_id: Schema.optionalKey(Schema.NullOr(Schema.String)),
  deleted: Schema.Boolean
})

export type SubTransaction = typeof SubTransaction.Type

export const Transaction = Schema.Struct({
  id: Schema.String,
  date: Schema.String,
  amount: Schema.Int,
  memo: Schema.NullOr(Schema.String),
  account_id: Schema.String,
  payee_id: Schema.optionalKey(Schema.NullOr(Schema.String)),
  payee_name: Schema.NullOr(Schema.String),
  category_id: Schema.NullOr(Schema.String),
  transfer_account_id: Schema.NullOr(Schema.String),
  transfer_transaction_id: Schema.optionalKey(Schema.NullOr(Schema.String)),
  cleared: Schema.optionalKey(Schema.Literals(["cleared", "uncleared", "reconciled"])),
  approved: Schema.optionalKey(Schema.Boolean),
  flag_color: Schema.optionalKey(Schema.NullOr(Schema.String)),
  deleted: Schema.Boolean,
  subtransactions: Schema.Array(SubTransaction)
})

export type Transaction = typeof Transaction.Type

export const Payee = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  transfer_account_id: Schema.NullOr(Schema.String),
  deleted: Schema.Boolean
})

export type Payee = typeof Payee.Type

export type NewScheduled = {
  readonly account_id: string
  readonly date: string
  readonly amount: number
  readonly category_id: string
  readonly memo: string
  readonly frequency: "never"
  readonly payee_name?: string
  readonly payee_id?: string
}

export type Target = { readonly amount: number; readonly date: string | null }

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
const MonthsBody = data(Schema.Struct({ months: Schema.Array(MonthSummary) }))
const MonthDetailBody = data(Schema.Struct({ month: MonthDetail }))
const ScheduledBody = data(Schema.Struct({ scheduled_transactions: Schema.Array(ScheduledTransaction) }))
const TransactionsBody = data(Schema.Struct({ transactions: Schema.Array(Transaction) }))
const PayeesBody = data(Schema.Struct({ payees: Schema.Array(Payee) }))
const CreatedGroupBody = data(Schema.Struct({ category_group: Schema.Struct({ id: Schema.String }) }))
const CreatedCategoryBody = data(Schema.Struct({ category: Schema.Struct({ id: Schema.String }) }))
const OneScheduledBody = data(Schema.Struct({ scheduled_transaction: ScheduledTransaction }))

const unreadable = (error: Schema.SchemaError) => new YnabError({ status: 200, detail: error.message })

const refused = (response: HttpClientResponse.HttpClientResponse): Effect.Effect<never, YnabError> =>
  HttpClientResponse.schemaBodyJson(Refusal)(response).pipe(
    Effect.map((body) => body.error.detail),
    Effect.orElseSucceed(() => "No reason given"),
    Effect.flatMap((detail) => Effect.fail(new YnabError({ status: response.status, detail })))
  )

const oneScheduled = (body: unknown) =>
  Schema.decodeUnknownEffect(OneScheduledBody)(body).pipe(
    Effect.mapBoth({ onSuccess: (decoded) => decoded.data.scheduled_transaction, onFailure: unreadable })
  )

const unreachable = (error: HttpClientError.HttpClientError) => new YnabError({ status: 0, detail: error.message })

const content = (response: HttpClientResponse.HttpClientResponse): Effect.Effect<unknown, YnabError> =>
  [200, 201].includes(response.status) ? response.json.pipe(Effect.mapError(unreachable)) : refused(response)

export class YnabClient extends Context.Service<
  YnabClient,
  {
    plans(token: string): Effect.Effect<ReadonlyArray<Plan>, YnabError>
    categories(token: string, planId: string): Effect.Effect<ReadonlyArray<CategoryGroup>, YnabError>
    accounts(token: string, planId: string): Effect.Effect<ReadonlyArray<Account>, YnabError>
    currentMonth(token: string, planId: string): Effect.Effect<Month, YnabError>
    months(token: string, planId: string): Effect.Effect<ReadonlyArray<MonthSummary>, YnabError>
    month(token: string, planId: string, month: string): Effect.Effect<MonthDetail, YnabError>
    scheduledTransactions(token: string, planId: string): Effect.Effect<ReadonlyArray<ScheduledTransaction>, YnabError>
    scheduledTransaction(
      token: string,
      planId: string,
      id: string
    ): Effect.Effect<Option.Option<ScheduledTransaction>, YnabError>
    transactions(token: string, planId: string, sinceDate: string): Effect.Effect<ReadonlyArray<Transaction>, YnabError>
    payees(token: string, planId: string): Effect.Effect<ReadonlyArray<Payee>, YnabError>
    setTarget(token: string, planId: string, categoryId: string, target: Target | null): Effect.Effect<void, YnabError>
    moveCategory(token: string, planId: string, categoryId: string, groupId: string): Effect.Effect<void, YnabError>
    createScheduled(
      token: string,
      planId: string,
      scheduled: NewScheduled
    ): Effect.Effect<ScheduledTransaction, YnabError>
    updateScheduled(
      token: string,
      planId: string,
      id: string,
      scheduled: NewScheduled
    ): Effect.Effect<ScheduledTransaction, YnabError>
    deleteScheduled(token: string, planId: string, id: string): Effect.Effect<void, YnabError>
    createCategoryGroup(token: string, planId: string, name: string): Effect.Effect<string, YnabError>
    createCategory(token: string, planId: string, groupId: string, name: string): Effect.Effect<string, YnabError>
    setAssigned(
      token: string,
      planId: string,
      month: string,
      categoryId: string,
      budgeted: number
    ): Effect.Effect<void, YnabError>
  }
>()("@sth-life/ynab/YnabClient") {
  static readonly layer: Layer.Layer<YnabClient, never, HttpClient.HttpClient> = Layer.effect(
    YnabClient,
    Effect.gen(function* () {
      const http = yield* HttpClient.HttpClient

      const send = (
        method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
        token: string,
        path: string,
        body?: unknown
      ): Effect.Effect<unknown, YnabError> => {
        const request = HttpClientRequest.make(method)(`${base}${path}`).pipe(HttpClientRequest.bearerToken(token))

        return http
          .execute(body === undefined ? request : HttpClientRequest.bodyJsonUnsafe(request, body))
          .pipe(Effect.mapError(unreachable), Effect.flatMap(content))
      }

      const json = (token: string, path: string): Effect.Effect<unknown, YnabError> => send("GET", token, path)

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
        months: Effect.fn("YnabClient.months")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/months`)

          return (yield* Schema.decodeUnknownEffect(MonthsBody)(body).pipe(Effect.mapError(unreadable))).data.months
        }),
        month: Effect.fn("YnabClient.month")(function* (token: string, planId: string, month: string) {
          const body = yield* json(token, `/plans/${planId}/months/${month}`)

          return (yield* Schema.decodeUnknownEffect(MonthDetailBody)(body).pipe(Effect.mapError(unreadable))).data.month
        }),
        scheduledTransactions: Effect.fn("YnabClient.scheduledTransactions")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/scheduled_transactions`)

          return (yield* Schema.decodeUnknownEffect(ScheduledBody)(body).pipe(Effect.mapError(unreadable))).data
            .scheduled_transactions
        }),
        scheduledTransaction: Effect.fn("YnabClient.scheduledTransaction")(function* (
          token: string,
          planId: string,
          id: string
        ) {
          const found = yield* json(token, `/plans/${planId}/scheduled_transactions/${id}`).pipe(
            Effect.asSome,
            Effect.catchIf(
              (error) => error.status === 404,
              () => Effect.succeedNone
            )
          )

          return yield* Option.match(found, {
            onNone: () => Effect.succeedNone,
            onSome: (body) => Effect.asSome(oneScheduled(body))
          })
        }),
        transactions: Effect.fn("YnabClient.transactions")(function* (
          token: string,
          planId: string,
          sinceDate: string
        ) {
          const body = yield* json(token, `/plans/${planId}/transactions?since_date=${encodeURIComponent(sinceDate)}`)

          return (yield* Schema.decodeUnknownEffect(TransactionsBody)(body).pipe(Effect.mapError(unreadable))).data
            .transactions
        }),
        payees: Effect.fn("YnabClient.payees")(function* (token: string, planId: string) {
          const body = yield* json(token, `/plans/${planId}/payees`)

          return (yield* Schema.decodeUnknownEffect(PayeesBody)(body).pipe(Effect.mapError(unreadable))).data.payees
        }),
        setTarget: Effect.fn("YnabClient.setTarget")(function* (
          token: string,
          planId: string,
          categoryId: string,
          target: Target | null
        ) {
          yield* send("PATCH", token, `/plans/${planId}/categories/${categoryId}`, {
            category:
              target === null
                ? { goal_target: null }
                : { goal_target: target.amount, goal_target_date: target.date, goal_needs_whole_amount: true }
          })
        }),
        moveCategory: Effect.fn("YnabClient.moveCategory")(function* (
          token: string,
          planId: string,
          categoryId: string,
          groupId: string
        ) {
          yield* send("PATCH", token, `/plans/${planId}/categories/${categoryId}`, {
            category: { category_group_id: groupId }
          })
        }),
        createScheduled: Effect.fn("YnabClient.createScheduled")(function* (
          token: string,
          planId: string,
          scheduled: NewScheduled
        ) {
          const created = yield* send("POST", token, `/plans/${planId}/scheduled_transactions`, {
            scheduled_transaction: scheduled
          })

          return yield* oneScheduled(created)
        }),
        updateScheduled: Effect.fn("YnabClient.updateScheduled")(function* (
          token: string,
          planId: string,
          id: string,
          scheduled: NewScheduled
        ) {
          const updated = yield* send("PUT", token, `/plans/${planId}/scheduled_transactions/${id}`, {
            scheduled_transaction: scheduled
          })

          return yield* oneScheduled(updated)
        }),
        deleteScheduled: Effect.fn("YnabClient.deleteScheduled")(function* (token: string, planId: string, id: string) {
          yield* send("DELETE", token, `/plans/${planId}/scheduled_transactions/${id}`)
        }),
        createCategoryGroup: Effect.fn("YnabClient.createCategoryGroup")(function* (
          token: string,
          planId: string,
          name: string
        ) {
          const body = yield* send("POST", token, `/plans/${planId}/category_groups`, { category_group: { name } })

          return (yield* Schema.decodeUnknownEffect(CreatedGroupBody)(body).pipe(Effect.mapError(unreadable))).data
            .category_group.id
        }),
        createCategory: Effect.fn("YnabClient.createCategory")(function* (
          token: string,
          planId: string,
          groupId: string,
          name: string
        ) {
          const body = yield* send("POST", token, `/plans/${planId}/categories`, {
            category: { name, category_group_id: groupId }
          })

          return (yield* Schema.decodeUnknownEffect(CreatedCategoryBody)(body).pipe(Effect.mapError(unreadable))).data
            .category.id
        }),
        setAssigned: Effect.fn("YnabClient.setAssigned")(function* (
          token: string,
          planId: string,
          month: string,
          categoryId: string,
          budgeted: number
        ) {
          yield* send("PATCH", token, `/plans/${planId}/months/${month}/categories/${categoryId}`, {
            category: { budgeted }
          })
        })
      })
    })
  )
}
