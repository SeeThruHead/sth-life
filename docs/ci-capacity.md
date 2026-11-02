# CI capacity

The suite job checks every app in one container on one boat `large` box (8 vCPU, 16 GB). On 1 Nov a kernel change
invalidated the shared moon cache, every app's suites ran at once, and the box was oversubscribed: moon started a task
per CPU, each vitest run started a worker per CPU, and the browser suites added Chromium on top. Tests that take
milliseconds timed out at 20 s, and the deploy needed two reruns. A GitHub runner never shows this because a job there
usually checks one project on its own machine; the nightly here does the same (one app per box) and never overloaded.

Nothing in CI may decide how much runs at once by counting CPUs alone. Three layers decide it instead.

## 1. Admission (reactive)

Every vitest run in the repo, in CI and on the Mac, goes through `governed` in `packages/testing/src/Suites.ts`, so no
project opts in or out. Before vitest starts a worker, `admit` (`packages/testing/src/Governor.ts`) reads the machine:

- CPUs and memory from the container's cgroup (`cpu.max`, `memory.max`, `memory.current`), else `/proc/meminfo`, else the
  OS (on the Mac, `kern.memorystatus_level`, since the OS's free memory leaves out the file cache);
- pressure stall information (`cpu.pressure`, `memory.pressure`, `io.pressure`), the share of the last 10 s that work was
  stalled waiting for that resource.

It then decides with the pure rules in `packages/testing/src/Capacity.ts`: a run gets at most `perRun` workers, never
more than the free share of the machine's `workers`, and only as many as fit in the memory left above `reserveMb`
(`workerMb` each, `browserMb` for a browser suite). While memory pressure or CPU pressure is over its limit, or nothing
fits, the run waits and says why (`ci-governor: waiting to start node tests: ...`). The first run on an idle machine
always starts with one worker, so nothing waits forever. Grants are files under `.moon/cache/governor`, one per vitest
process, removed when the process exits; a grant whose process died is dropped by the next run.

A granted run also gets longer timeouts the more the machine is stalling: `1 + (CPU + IO pressure) / 50`, up to
`maxTimeoutScale`. A box that is still hydrating its disk or under a burst gives tests time instead of failing them.

## 2. Order and limits (static)

- moon runs at most `moonConcurrency` tasks at once (`--concurrency`, from the same profile; half the CPUs by default),
  read in the Dagger check from `bun run capacity:concurrency` in `packages/testing`.
- Every task that drives a browser (each app's `test-components` and `e2e`) holds moon's `browser` mutex, so only one
  Chromium suite runs at a time. A new browser task gets `options: { mutex: browser }`.
- Inside the Dagger container everything the check runs has an OOM score of 1000, so if memory ever runs out the
  kernel kills a test process, not the runner or the box.

## 3. Measurement and the limits

While the check runs, the Dagger check samples free memory and pressure every 2 s into `governor/samples.txt` in the
reports, and each admission writes `governor/<project>.<task>.<suite>.json` (workers granted, time waited, reasons,
machine). At the end `bun run capacity:summary` prints the run's capacity: peak memory used, lowest free memory, the worst
CPU, memory and IO pressure, how long runs waited for room, and how many tests timed out
(`packages/testing/src/Pressure.ts`). With `--capacity enforce` the check fails when memory peaked over 90%, memory
pressure over 25%, or any test timed out, even one that passed on a retry.

## The hill climb

The settings are tuned by an agentic hill climb: one measured change at a time against a fixed input, kept only when the
metric improves without breaking what is frozen.

- **Fixed input**: the cold suite check, `capacity.yml` (Actions, run workflow): the whole suite with `--moon-cache off`,
  so every task runs, which is the run that overloaded the box.
- **Metric**: the check's wall time (the summary's seconds).
- **Frozen**: zero breaches of the limits above; the check passes.
- **Levers**, one per round, as `CI_GOVERNOR_*` settings in the workflow's `governor` input: `MOON_CONCURRENCY`,
  `PER_RUN`, `WORKERS`, `WORKER_MB`, `BROWSER_MB`, `RESERVE_MB`, `MAX_CPU_PRESSURE`, `MAX_MEMORY_PRESSURE`,
  `MAX_TIMEOUT_SCALE`.

A round: run the fixed input with the current settings, read the summary and the slowest tasks in the moon report, name
the main cause in one sentence (waiting for admission, CPU-bound, memory-bound, one long task), change the one lever
that owns it, run it again, compare, and keep or revert. A kept change becomes the default in `defaultProfile`, and the
nightly `suite-capacity` job, which runs the same cold check with `--capacity enforce` every night, is the check that
would fail if a later change made CI overload the box again.

| Round | Change | Wall time | Peak memory | Worst memory pressure | Waited | Timeouts | Kept |
| --- | --- | --- | --- | --- | --- | --- | --- |
