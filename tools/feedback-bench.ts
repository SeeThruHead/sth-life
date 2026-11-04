import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { argv, env, stdout } from "node:process"

type Target = { readonly source: string; readonly test: string; readonly packageDir: string; readonly related: string }

type Edit = { readonly name: string; readonly targets: ReadonlyArray<Target> }

type Ran = {
  readonly code: number
  readonly seconds: number
  readonly cpu: number
  readonly peakMb: number
  readonly output: string
}

type Tasks = { readonly ran: number; readonly cached: number }

type Measured = {
  readonly edit: string
  readonly file: string
  readonly editLoop: {
    readonly median: number
    readonly runs: ReadonlyArray<number>
    readonly cpu: number
    readonly passed: boolean
  }
  readonly commit: { readonly seconds: number; readonly cpu: number; readonly peakMb: number; readonly tasks: Tasks }
  readonly push: { readonly seconds: number; readonly cpu: number; readonly peakMb: number; readonly tasks: Tasks }
  readonly guard: boolean
  readonly score: number
}

const repo = new URL("..", import.meta.url).pathname.replace(/\/$/, "")
const tree = `${env["HOME"] ?? ""}/.herdr/worktrees/sth-life/bench-feedback`
const ledger = `${repo}/bench/feedback.jsonl`
const flag = (name: string) => argv.includes(`--${name}`)
const option = (name: string) => argv[argv.indexOf(`--${name}`) + 1]
const lever = flag("lever") ? (option("lever") ?? "") : "baseline"
const cold = flag("cold")
const loopRuns = 5

const edits: ReadonlyArray<Edit> = [
  {
    name: "leaf",
    targets: [
      {
        source: "packages/habits/domain/src/progress/Streak.ts",
        test: "packages/habits/domain/src/progress/Streak.test.ts",
        packageDir: "packages/habits/domain",
        related: "test:related"
      },
      {
        source: "apps/habits/src/domains/progress/Streak.ts",
        test: "apps/habits/src/domains/progress/Streak.test.ts",
        packageDir: "apps/habits",
        related: "test:related:pure"
      }
    ]
  },
  {
    name: "shared",
    targets: [
      {
        source: "packages/shared/kernel/src/Day.ts",
        test: "packages/shared/kernel/src/Day.test.ts",
        packageDir: "packages/shared/kernel",
        related: "test:related"
      },
      {
        source: "packages/kernel/src/Day.ts",
        test: "packages/kernel/src/Day.test.ts",
        packageDir: "packages/kernel",
        related: "test:related"
      }
    ]
  },
  {
    name: "ui",
    targets: [
      {
        source: "packages/habits/ui/src/components/data/Meter.ts",
        test: "packages/habits/ui/src/components/Components.stories.ts",
        packageDir: "packages/habits/ui",
        related: "test:related:components"
      },
      {
        source: "apps/habits/src/client/components/data/Meter.ts",
        test: "apps/habits/src/client/components/Components.stories.ts",
        packageDir: "apps/habits",
        related: "test:related:components"
      }
    ]
  }
]

const timed = (line: string, name: string): number => {
  const found = new RegExp(`([\\d.]+)\\s+${name}`).exec(line)

  return found === null ? 0 : Number(found[1])
}

const run = async (command: ReadonlyArray<string>, cwd: string): Promise<Ran> => {
  const started = performance.now()
  const child = Bun.spawn(["nice", "/usr/bin/time", "-l", ...command], {
    cwd,
    env: { ...env, GIT_EDITOR: "true", PAGER: "cat" },
    stdout: "pipe",
    stderr: "pipe"
  })
  const [out, err] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  const code = await child.exited
  const summary = err.split("\n").find((line) => line.includes(" real ")) ?? ""
  const resident = /(\d+)\s+maximum resident set size/.exec(err)

  return {
    code,
    seconds: (performance.now() - started) / 1000,
    cpu: timed(summary, "user") + timed(summary, "sys"),
    peakMb: resident === null ? 0 : Math.round(Number(resident[1]) / 1_000_000),
    output: `${out}\n${err}`
  }
}

const git = (args: ReadonlyArray<string>) => run(["git", ...args], tree)

const tasksOf = (): Tasks => {
  const report = `${tree}/.moon/cache/runReport.json`
  if (!existsSync(report)) return { ran: 0, cached: 0 }
  const parsed: unknown = JSON.parse(readFileSync(report, "utf8"))
  const actions = Array.isArray(Reflect.get(Object(parsed), "actions")) ? Reflect.get(Object(parsed), "actions") : []
  const statuses: ReadonlyArray<string> = actions.map((action: unknown) =>
    String(Reflect.get(Object(action), "status"))
  )
  const tasks = statuses.filter((status) => status !== "skipped")

  return { ran: tasks.length, cached: tasks.filter((status) => status.startsWith("cached")).length }
}

const editLoop = async (target: Target, original: { source: string; test: string }) => {
  const files = [target.source, target.test].map((file) => file.slice(target.packageDir.length + 1))
  const rounds = await Array.from({ length: loopRuns }, (_, index) => index + 1).reduce(
    async (earlier: Promise<ReadonlyArray<Ran>>, round) => {
      const done = await earlier
      writeFileSync(`${tree}/${target.source}`, `${original.source}\nexport const benchEdit = ${round}\n`)
      writeFileSync(`${tree}/${target.test}`, `${original.test}\nexport const benchTouch = ${round}\n`)

      return [...done, await run(["bun", "run", target.related, ...files], `${tree}/${target.packageDir}`)]
    },
    Promise.resolve([])
  )
  const runs = rounds.map((round) => (round.code === 0 ? round.seconds : 120))
  const sorted = [...runs].toSorted((a, b) => a - b)

  return {
    median: sorted[Math.floor(sorted.length / 2)] ?? 0,
    runs,
    cpu: rounds.reduce((total, round) => total + round.cpu, 0),
    passed: rounds.every((round) => round.code === 0)
  }
}

const forgetLocalCache = () => {
  const cache = `${tree}/.moon/cache`
  if (!existsSync(cache)) return
  rmSync(`${tree}/.moon/cache-cold`, { recursive: true, force: true })
  renameSync(cache, `${tree}/.moon/cache-cold`)
}

const measure = async (edit: Edit, base: string): Promise<Measured> => {
  const target = edit.targets.find((each) => existsSync(`${tree}/${each.source}`))
  if (target === undefined) throw new Error(`no file for the ${edit.name} edit`)
  await git(["reset", "--hard", base])
  const original = {
    source: readFileSync(`${tree}/${target.source}`, "utf8"),
    test: readFileSync(`${tree}/${target.test}`, "utf8")
  }
  const loop = await editLoop(target, original)
  if (cold) forgetLocalCache()
  await git(["add", "-A"])
  const commit = await git(["commit", "-q", "-m", `bench: ${edit.name} edit`])
  const commitTasks = tasksOf()
  if (cold) forgetLocalCache()
  const push = await run(["bun", "run", "--silent", "hook:push"], tree)
  const pushTasks = tasksOf()
  await git(["reset", "--hard", base])
  const cpu = loop.cpu + commit.cpu + push.cpu
  const guard = loop.passed && commit.code === 0 && push.code === 0

  return {
    edit: edit.name,
    file: target.source,
    editLoop: loop,
    commit: { seconds: commit.seconds, cpu: commit.cpu, peakMb: commit.peakMb, tasks: commitTasks },
    push: { seconds: push.seconds, cpu: push.cpu, peakMb: push.peakMb, tasks: pushTasks },
    guard,
    score: loop.median + commit.seconds + push.seconds + cpu / 4
  }
}

const prepare = async (base: string) => {
  const made = existsSync(tree)
    ? undefined
    : await run(["wt", "switch", "--create", "bench-feedback", "--base", base, "--no-cd"], repo)
  if (made !== undefined && made.code !== 0) throw new Error(`could not make the bench worktree:\n${made.output}`)
  await git(["fetch", "-q", repo, base])
  await git(["reset", "--hard", base])
  await run(["bun", "install", "--frozen-lockfile"], tree)
  const warm = cold ? undefined : await run(["bun", "run", "--silent", "hook:push"], tree)
  if (warm !== undefined && warm.code !== 0) throw new Error(`the push hook fails on ${base} itself:\n${warm.output}`)
}

const base = (
  await new Response(Bun.spawn(["git", "rev-parse", "HEAD"], { cwd: repo, stdout: "pipe" }).stdout).text()
).trim()
await prepare(base)
const results = await edits.reduce(
  async (earlier: Promise<ReadonlyArray<Measured>>, edit) => [...(await earlier), await measure(edit, base)],
  Promise.resolve([])
)
const entry = {
  atMs: Math.round(performance.timeOrigin + performance.now()),
  commit: base,
  lever,
  mode: cold ? "cold" : "warm",
  guard: results.every((result) => result.guard),
  score: results.reduce((total, result) => total + result.score, 0),
  edits: results
}
mkdirSync(`${repo}/bench`, { recursive: true })
appendFileSync(ledger, `${JSON.stringify(entry)}\n`)
stdout.write(
  `${entry.mode} ${lever}: score ${entry.score.toFixed(1)}, guard ${entry.guard ? "held" : "FAILED"}\n${results
    .map(
      (result) =>
        `  ${result.edit}: edit loop ${result.editLoop.median.toFixed(2)} s, commit ${result.commit.seconds.toFixed(1)} s (${result.commit.tasks.cached}/${result.commit.tasks.ran} cached), push ${result.push.seconds.toFixed(1)} s (${result.push.tasks.cached}/${result.push.tasks.ran} cached), CPU ${(result.editLoop.cpu + result.commit.cpu + result.push.cpu).toFixed(0)} s`
    )
    .join("\n")}\n`
)
