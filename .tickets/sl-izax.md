---
id: sl-izax
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# The durable runner: runs, a step journal, waiting on events, keyed commands, weekly schedules


## Notes

**2026-10-28T23:30:56Z**

framework/Workflow.ts and WorkflowRepo.ts. A workflow is Workflow.make(name, inputSchema, (input, steps) => Effect). steps.step(name, schema, effect) runs the effect once and journals its result; on replay it returns the journalled value. steps.waitFor(name, key, schema) returns a journalled or already-arrived signal, otherwise the run parks as waiting on that key. Workflows.layer(registered) (register(workflow, context) captures its services, like deliverers): start(workflow, runId, input) is idempotent by run id; signal(key, schema, payload) keeps the signal (early signals wait for the run) and resumes runs waiting on it; resumeDue drives runs that are new or retrying; Workflows.worker every 30 s. A failure or defect is recorded and retried after 30 s doubling, up to 8 tries, then the run is failed with its last error. Tables (WorkflowRepo.setup, included by the app that runs workflows): framework_workflow_runs, framework_workflow_steps, framework_workflow_signals. Bodies must be deterministic given the journal: anything that reads the clock or calls out goes inside a step.
