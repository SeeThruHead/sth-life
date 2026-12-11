import { assert, it } from "@effect/vitest"
import { Effect, Schema } from "effect"

const Report = Schema.fromJsonString(
  Schema.Struct({
    diagnostics: Schema.Array(
      Schema.Struct({
        code: Schema.String,
        filename: Schema.String,
        labels: Schema.Array(Schema.Struct({ span: Schema.Struct({ line: Schema.Int }) }))
      })
    )
  })
)

const expected = [
  "casts.ts sth(no-casts) 1",
  "comments.ts sth(no-comments) 1",
  "days.ts house(days-from-clock) 3",
  "deterministic.ts effecttsgo(global-date) 1",
  "deterministic.ts effecttsgo(global-date) 1",
  "deterministic.ts effecttsgo(global-random) 1",
  "deterministic.ts sth(deterministic) 1",
  "deterministic.ts sth(deterministic) 1",
  "deterministic.ts sth(deterministic) 1",
  "floating-effect.ts effecttsgo(floating-effect) 4",
  "gen-wrapper.ts sth(no-gen-wrapper) 2",
  "let.ts sth(no-let) 2",
  "loops.ts sth(no-loops) 3",
  "loops.ts sth(no-mutation) 3",
  "multiline-logical.ts sth(no-multiline-logical) 2",
  "mutation.ts sth(no-mutation) 2",
  "mutation.ts sth(no-mutation) 3",
  "mutation.ts sth(no-mutation) 4",
  "nested-if.ts sth(no-nested-if) 3",
  "packages/framework/src/client/pages/Shell.ts house(boundaries) 1",
  "packages/framework/src/client/pages/Shell.ts house(markup-in-components) 2",
  "run.ts sth(run-at-entry-only) 2",
  "src/client/pages/today/Form.ts house(boundaries) 1",
  "src/client/pages/today/Markup.ts house(markup-in-components) 3",
  "src/client/pages/today/Markup.ts house(markup-in-components) 4",
  "src/client/pages/today/TodayPage.ts house(boundaries) 1",
  "src/client/pages/today/TodayPage.ts house(boundaries) 3",
  "src/client/pages/today/TodayPage.ts house(boundaries) 4",
  "src/client/pages/today/TodayPage.ts house(boundaries) 6",
  "src/client/pages/today/TodayPage.ts house(boundaries) 7",
  "src/client/pages/today/TodayPage.ts house(boundaries) 8",
  "src/client/pages/today/TodayPage.ts house(boundaries) 9",
  "src/client/pages/today/limits.ts house(shared-logic) 1",
  "src/domains/catalogue/Catalogue.ts house(boundaries) 1",
  "src/domains/catalogue/Catalogue.ts house(boundaries) 2",
  "src/domains/catalogue/migrations.ts house(days-from-clock) 5",
  "src/domains/tracking/Limits.ts house(shared-logic) 1",
  "src/domains/tracking/Streak.ts house(boundaries) 2",
  "src/features/log/handlers.ts house(boundaries) 1",
  "src/features/plan/contract.ts sth(transports-from-contract) 4",
  "src/features/plan/contract.ts sth(transports-from-contract) 5",
  "src/features/plan/contract.ts sth(transports-from-contract) 6",
  "src/features/plan/contract.ts sth(transports-from-contract) 7",
  "src/features/plan/contract.ts sth(transports-from-contract) 8"
]

class NoReport extends Schema.TaggedError<NoReport, { readonly brand: unique symbol }>()("NoReport", {
  hint: Schema.String,
  stderr: Schema.String
}) {}

const textOf = (stream: ReadableStream<Uint8Array>) => Effect.promise(() => new Response(stream).text())

const lintFixtures = Effect.gen(function* () {
  const child = Bun.spawn(
    [
      "./node_modules/.bin/effect-tsgo",
      "--tsrs-lint",
      "oxlint",
      "--no-ignore",
      "-c",
      "fixtures.oxlintrc.json",
      "-f",
      "json",
      "fixtures"
    ],
    { stdout: "pipe", stderr: "pipe" }
  )

  const [stdout, stderr] = yield* Effect.all([textOf(child.stdout), textOf(child.stderr)])

  return yield* Schema.decodeEffect(Report)(stdout).pipe(
    Effect.mapError(
      () =>
        new NoReport({
          hint: "oxlint printed no report; the effecttsgo rules only load when oxlint runs through `effect-tsgo --tsrs-lint oxlint`",
          stderr
        })
    )
  )
})

it.effect(
  "each house rule, and the Effect rules only the effect-tsgo wrapper loads, report exactly the fixture lines they should, and clean code reports nothing",
  () =>
    Effect.gen(function* () {
      const report = yield* lintFixtures

      const found = report.diagnostics
        .map(
          (d) =>
            `${d.filename.replace(/^.*lint\/fixtures\//, "").replace(/^fixtures\//, "")} ${d.code} ${d.labels[0]?.span.line ?? 0}`
        )
        .toSorted()

      assert.deepStrictEqual(found, expected)
    })
)
