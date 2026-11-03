import { argv, stdout } from "node:process"
import { Schema } from "effect"

type Targets = { readonly plain: ReadonlyArray<string>; readonly browser: ReadonlyArray<string> }

const browserSuites = ["test-components", "dev-smoke"]

const plainSuites = ["typecheck", "lint", "format", "test-pure", "test-logic", "test-server"]

const Project = Schema.fromJsonString(
  Schema.Struct({
    dependencies: Schema.optional(Schema.Array(Schema.Struct({ id: Schema.String }))),
    tasks: Schema.Record(Schema.String, Schema.Unknown)
  })
)

const describe = async (id: string) =>
  Schema.decodeSync(Project)(
    await new Response(
      Bun.spawn(["bun", "run", "--silent", "moon", "project", id, "--json"], { stdout: "pipe" }).stdout
    ).text()
  )

const targetsOf = async (id: string): Promise<Targets> => {
  const project = await describe(id)
  const has = (task: string) => Object.hasOwn(project.tasks, task)
  const whole = has("test") && !browserSuites.some(has) ? ["test"] : []
  const upstream = await Promise.all((project.dependencies ?? []).map((dependency) => targetsOf(dependency.id)))

  return {
    plain: [
      ...[...plainSuites, ...whole].filter(has).map((task) => `${id}:${task}`),
      ...upstream.flatMap((each) => each.plain)
    ],
    browser: [...browserSuites.filter(has).map((task) => `${id}:${task}`), ...upstream.flatMap((each) => each.browser)]
  }
}

const targets = await targetsOf(argv[2] ?? "")
const chosen = argv[3] === "browser" ? targets.browser : targets.plain

stdout.write(`${[...new Set(chosen)].join(" ")}\n`)
