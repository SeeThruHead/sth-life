---
id: sl-hkqj
status: closed
deps: []
links: []
created: 2026-10-24T14:44:51Z
type: task
priority: 1
assignee: Shane Keulen
parent: sl-fn6y
---
# Framework step 1: move the identical leaf modules (components, theme, client API pieces, story harness) into packages/framework, taking the better version where habits and wish-farm drifted; both apps import them and delete their copies


## Notes

**2026-10-24T15:18:52Z**

Step 1 done: theme and appearance, 22 components (union where they drifted), AppVersion, SyncTransport, Telemetry, HttpTracing, TelemetryRoutes, SyncRoutes, the story harness and Storybook preview. Left for step 4 (they take each app's API or LiveStore schema): ApiClient, LocalStore, the LiveStore worker. Phone and desk shells stay app-owned (navigation). Framework components are still tested through each app's stories: sl-ug3k.
