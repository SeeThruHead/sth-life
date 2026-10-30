import { Effect, Schedule } from "effect"
import { BudgetApi, BudgetRefused } from "@sth-life/budget-contract/Budget.ts"
import type { Person } from "@sth-life/framework/Internal.ts"
import { YnabClient } from "@sth-life/ynab/YnabClient.ts"
import type { YnabError } from "@sth-life/ynab/YnabClient.ts"
import { Commands } from "../../domains/commands/Commands.ts"
import { Connections } from "../../domains/connections/Connections.ts"

const refused = (error: YnabError) => new BudgetRefused({ reason: error.message })

const transient = (error: YnabError): boolean => error.status === 0 || error.status === 429 || error.status >= 500

const patiently = <A>(effect: Effect.Effect<A, YnabError>): Effect.Effect<A, YnabError> =>
  effect.pipe(Effect.retry({ schedule: Schedule.exponential("1 second"), times: 3, while: transient }))

export const BudgetHandlers = BudgetApi.toLayer(
  Effect.gen(function* () {
    const connections = yield* Connections
    const commands = yield* Commands
    const ynab = yield* YnabClient

    const account = Effect.fnUntraced(function* (person: Person) {
      const opened = yield* connections.open(person)

      return { person, ...opened }
    })

    const reading = <A>(person: Person, read: (token: string, planId: string) => Effect.Effect<A, YnabError>) =>
      Effect.flatMap(account(person), (found) => read(found.token, found.planId).pipe(Effect.mapError(refused)))

    return BudgetApi.of({
      Connect: ({ person, token }) => connections.connect(person, token),
      Disconnect: ({ person }) => connections.disconnect(person),
      Connection: ({ person }) => connections.connection(person),
      Categories: ({ person }) => reading(person, ynab.categories),
      Accounts: ({ person }) => reading(person, ynab.accounts),
      CurrentMonth: ({ person }) => reading(person, ynab.currentMonth),
      MonthOf: ({ person, month }) => reading(person, (token, planId) => ynab.month(token, planId, month)),
      Months: ({ person }) => reading(person, ynab.months),
      Scheduled: ({ person }) => reading(person, ynab.scheduledTransactions),
      Transactions: ({ person, since }) => reading(person, (token, planId) => ynab.transactions(token, planId, since)),
      Payees: ({ person }) => reading(person, ynab.payees),
      SetTarget: ({ person, categoryId, target }) =>
        reading(person, (token, planId) => patiently(ynab.setTarget(token, planId, categoryId, target))),
      MoveCategory: ({ person, categoryId, groupId }) =>
        reading(person, (token, planId) => patiently(ynab.moveCategory(token, planId, categoryId, groupId))),
      Unschedule: ({ person, scheduledId }) =>
        reading(person, (token, planId) =>
          patiently(ynab.deleteScheduled(token, planId, scheduledId)).pipe(
            Effect.catchIf(
              (error) => error.status === 404,
              () => Effect.void
            )
          )
        ),
      EnsureCategory: ({ person, group, name }) =>
        Effect.flatMap(account(person), (found) =>
          Effect.map(commands.ensureCategory(found, group, name), (categoryId) => ({ categoryId }))
        ),
      Assign: ({ person, commandId, categoryId, month, change }) =>
        Effect.flatMap(account(person), (found) =>
          Effect.map(commands.assign(found, { commandId, categoryId, month, change }), (assigned) => ({ assigned }))
        )
    })
  })
)
