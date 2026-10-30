import { isQuarantined, quarantinedIn, type QuarantineList } from "../Quarantine.ts"
import type { TestRecord, TestReport } from "../TestReport.ts"
import type { TaskRun } from "./Moon.ts"

export type Kind = "task" | "test_failure" | "flake" | "quarantined"

export type Event = {
  readonly kind: Kind
  readonly body: string
  readonly attributes: Readonly<Record<string, string | number>>
}

export type Prior = {
  readonly kind: string
  readonly app: string
  readonly task: string
  readonly file: string
  readonly test: string
  readonly how: string
}

export type Collected = {
  readonly tasks: ReadonlyArray<TaskRun>
  readonly tests: ReadonlyArray<TestReport>
  readonly quarantine: QuarantineList
}

const taskEvent = (task: TaskRun): Event => ({
  kind: "task",
  body: `${task.app}:${task.task} ${task.status}${task.cached ? " (cached)" : ""}`,
  attributes: {
    app: task.app,
    task: task.task,
    status: task.status,
    cached: String(task.cached),
    duration_ms: task.durationMs
  }
})

const testsWhere = (
  reports: ReadonlyArray<TestReport>,
  keep: (report: TestReport, test: TestRecord) => boolean
): ReadonlyArray<readonly [TestReport, TestRecord]> =>
  reports.flatMap((report) => report.tests.filter((test) => keep(report, test)).map((test) => [report, test] as const))

const failureEvent = ([report, test]: readonly [TestReport, TestRecord]): Event => ({
  kind: "test_failure",
  body: `${report.app}:${report.task} failed: ${test.test}`,
  attributes: { app: report.app, task: report.task, file: test.file, test: test.test, error: test.error ?? "" }
})

const flakeEvent = (how: "retry" | "rerun", app: string, task: string, file: string, test: string): Event => ({
  kind: "flake",
  body: `${app}:${task} flaked (${how}): ${test}`,
  attributes: { app, task, file, test, how }
})

const quarantinedEvent = ([report, test]: readonly [TestReport, TestRecord]): Event => ({
  kind: "quarantined",
  body: `${report.app} quarantined: ${test.test}`,
  attributes: { app: report.app, file: test.file, test: test.test }
})

const key = (prior: Pick<Prior, "app" | "task" | "file" | "test">): string =>
  JSON.stringify([prior.app, prior.task, prior.file, prior.test])

const rerunFlakes = (tasks: ReadonlyArray<TaskRun>, prior: ReadonlyArray<Prior>): ReadonlyArray<Event> => {
  const proven = new Set(
    tasks.filter((task) => !task.cached && task.status === "passed").map((task) => `${task.app}:${task.task}`)
  )
  const reported = new Set(prior.filter((event) => event.kind === "flake" && event.how === "rerun").map(key))
  const failures = prior.filter((event) => event.kind === "test_failure" && proven.has(`${event.app}:${event.task}`))
  const fresh = new Map(failures.filter((event) => !reported.has(key(event))).map((event) => [key(event), event]))
  return [...fresh.values()].map((event) => flakeEvent("rerun", event.app, event.task, event.file, event.test))
}

export const eventsOf = (collected: Collected, prior: ReadonlyArray<Prior>): ReadonlyArray<Event> => [
  ...collected.tasks.map(taskEvent),
  ...testsWhere(collected.tests, (_, test) => test.state === "failed").map(failureEvent),
  ...testsWhere(collected.tests, (_, test) => test.state === "passed" && test.flaky).map(([report, test]) =>
    flakeEvent("retry", report.app, report.task, test.file, test.test)
  ),
  ...rerunFlakes(collected.tasks, prior),
  ...testsWhere(
    collected.tests,
    (report, test) =>
      test.state === "skipped" && isQuarantined(quarantinedIn(collected.quarantine, report.app), test.file, test.test)
  ).map(quarantinedEvent)
]

export const needsHistory = (tasks: ReadonlyArray<TaskRun>): boolean =>
  tasks.some((task) => !task.cached && task.status === "passed")
