import { BunCrypto } from "@effect/platform-bun"
import { ConfigProvider, Effect, Layer, Ref } from "effect"
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http"
import { BudgetApi } from "@sth-life/budget-contract/Budget.ts"
import * as Database from "@sth-life/framework/Database.ts"
import * as Internal from "@sth-life/framework/Internal.ts"
import { withPlatform } from "@sth-life/platform/Migrations.ts"
import { YnabClient, YnabError } from "@sth-life/ynab/YnabClient.ts"
import type { Category, CategoryGroup } from "@sth-life/ynab/YnabClient.ts"
import { routesWith } from "../src/app/Definition.ts"
import { migrations } from "../src/app/migrations.ts"

export type Fake = {
  readonly groups: ReadonlyArray<CategoryGroup>
  readonly assigned: ReadonlyMap<string, number>
  readonly calls: ReadonlyArray<string>
  readonly failNextAssign: boolean
  readonly busyTargets: number
}

export const category = (id: string, name: string, extra: Partial<Category> = {}): Category => ({
  id,
  category_group_id: "g",
  name,
  hidden: false,
  deleted: false,
  budgeted: 0,
  balance: 0,
  goal_type: null,
  goal_target: null,
  goal_cadence: null,
  goal_cadence_frequency: null,
  goal_day: null,
  goal_target_month: null,
  ...extra
})

export const group = (id: string, name: string, categories: ReadonlyArray<Category>, hidden = false) => ({
  id,
  name,
  hidden,
  deleted: false,
  categories
})

export const startingGroups = [
  group("g-spend", "Spending", [category("c-fun", "Discretionary")]),
  group("g-old", "Wish Farm", [category("c-reward", "Habit reward")], true)
]

const unauthorized = new YnabError({ status: 401, detail: "Unauthorized" })

const noted = (fake: Ref.Ref<Fake>, call: string) =>
  Ref.update(fake, (state) => ({ ...state, calls: [...state.calls, call] }))

const tokenOk = (token: string) => (token === "good" || token === "empty" ? Effect.void : Effect.fail(unauthorized))

export const fakeYnab = (fake: Ref.Ref<Fake>) =>
  Layer.succeed(
    YnabClient,
    YnabClient.of({
      plans: (token) =>
        tokenOk(token).pipe(
          Effect.as(
            token === "empty"
              ? []
              : [
                  { id: "p-old", name: "Old budget", last_modified_on: "2025-01-01T00:00:00Z" },
                  { id: "p-new", name: "My budget", last_modified_on: "2026-10-27T00:00:00Z" },
                  { id: "p-never", name: "Never", last_modified_on: null }
                ]
          )
        ),
      categories: (token, planId) =>
        Effect.andThen(
          noted(fake, `categories ${token} ${planId}`),
          Effect.map(Ref.get(fake), (state) => state.groups)
        ),
      accounts: (token, planId) => Effect.as(noted(fake, `accounts ${token} ${planId}`), []),
      currentMonth: (token, planId) =>
        Effect.as(noted(fake, `current ${token} ${planId}`), { month: "2026-10-01", to_be_budgeted: 5260 }),
      months: (token, planId) =>
        Effect.as(noted(fake, `months ${token} ${planId}`), [
          { month: "2026-10-01", budgeted: 100000, to_be_budgeted: 5260, deleted: false }
        ]),
      month: (_token, _planId, month) =>
        Effect.map(Ref.get(fake), (state) => ({
          month,
          to_be_budgeted: 0,
          categories: [...state.assigned].map(([id, budgeted]) => ({
            id,
            name: id,
            budgeted,
            activity: 0,
            balance: budgeted,
            deleted: false
          }))
        })),
      scheduledTransactions: (token, planId) => Effect.as(noted(fake, `scheduled ${token} ${planId}`), []),
      scheduledTransaction: () => Effect.die("not used"),
      transactions: (token, planId, since) => Effect.as(noted(fake, `transactions ${token} ${planId} ${since}`), []),
      payees: (token, planId) => Effect.as(noted(fake, `payees ${token} ${planId}`), []),
      setTarget: (_token, _planId, categoryId, target) =>
        Effect.flatMap(
          Ref.modify(fake, (state): readonly [boolean, Fake] => [
            state.busyTargets > 0,
            { ...state, busyTargets: Math.max(0, state.busyTargets - 1) }
          ]),
          (busy) =>
            busy
              ? Effect.fail(new YnabError({ status: 503, detail: "busy" }))
              : noted(fake, `target ${categoryId} ${target === null ? "none" : target.amount}`)
        ),
      moveCategory: (_token, _planId, categoryId, groupId) => noted(fake, `move ${categoryId} ${groupId}`),
      createScheduled: () => Effect.die("not used"),
      updateScheduled: () => Effect.die("not used"),
      deleteScheduled: (_token, _planId, id) =>
        id === "gone"
          ? Effect.fail(new YnabError({ status: 404, detail: "Not found" }))
          : id === "refused"
            ? Effect.fail(new YnabError({ status: 500, detail: "Broken" }))
            : noted(fake, `unschedule ${id}`),
      createCategoryGroup: (_token, _planId, name) =>
        Effect.as(
          Ref.update(fake, (state) => ({
            ...state,
            calls: [...state.calls, `create group ${name}`],
            groups: [...state.groups, group("g-made", name, [])]
          })),
          "g-made"
        ),
      createCategory: (_token, _planId, groupId, name) =>
        Effect.as(
          Ref.update(fake, (state) => ({
            ...state,
            calls: [...state.calls, `create category ${name} in ${groupId}`],
            groups: state.groups.map((each) =>
              each.id === groupId ? { ...each, categories: [...each.categories, category("c-made", name)] } : each
            )
          })),
          "c-made"
        ),
      setAssigned: (_token, _planId, month, categoryId, budgeted) =>
        Effect.flatMap(Ref.get(fake), (state) =>
          state.failNextAssign
            ? Effect.andThen(
                Ref.update(fake, (now) => ({ ...now, failNextAssign: false })),
                Effect.fail(new YnabError({ status: 0, detail: "connection reset" }))
              )
            : Ref.update(fake, (now) => ({
                ...now,
                calls: [...now.calls, `assign ${month} ${categoryId} ${budgeted}`],
                assigned: new Map([...now.assigned, [categoryId, budgeted]])
              }))
        )
    })
  )

const environment = (key: string) =>
  ConfigProvider.layer(
    ConfigProvider.fromUnknown({
      SUITE_INTERNAL_KEY: key,
      SUITE_PEERS: "ynab=http://ynab.test",
      TOKEN_KEY: "AwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwM"
    })
  )

const throughHandler = (handler: (request: Request) => Promise<Response>) =>
  Layer.succeed(HttpClient.HttpClient)(
    HttpClient.make((request, url) =>
      Effect.promise(async () => {
        const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : null
        const answer = await handler(new Request(url, { method: request.method, headers: request.headers, body }))

        return HttpClientResponse.fromWeb(request, answer)
      })
    )
  )

export const startingFake: Fake = {
  groups: startingGroups,
  assigned: new Map([["c-fun", 100000]]),
  calls: [],
  failNextAssign: false,
  busyTargets: 0
}

export const connector = Effect.gen(function* () {
  const fake = yield* Ref.make(startingFake)
  const routes = routesWith(fakeYnab(fake)).pipe(
    Layer.provide(Database.layer({ filename: ":memory:", migrations: withPlatform(migrations) })),
    Layer.provide([environment("s3cret"), BunCrypto.layer])
  )
  const { handler, dispose } = HttpRouter.toWebHandler(routes, { disableLogger: true })
  yield* Effect.addFinalizer(() => Effect.promise(dispose))
  const callAs = (key: string) =>
    Internal.client("ynab", BudgetApi).pipe(Effect.provide(Layer.mergeAll(throughHandler(handler), environment(key))))

  return { fake, budget: yield* callAs("s3cret"), stranger: yield* callAs("guess") }
})
