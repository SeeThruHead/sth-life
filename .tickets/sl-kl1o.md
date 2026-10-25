---
id: sl-kl1o
status: closed
deps: []
links: []
created: 2026-10-25T19:33:43Z
type: task
priority: 1
assignee: Shane Keulen
---
# Publish smoke-checks the built suite image before pushing it

sth-retro shipped an image missing data files that e2e and Dagger never saw, because both run from the checkout, while /healthz stayed 200. Audit of apps/suite/Dockerfile: the server reads only src and dist/client, both copied, so no gap today. scripts/ci/smoke starts the built image, and on each exposed port loads /, every file it links (200, non-empty, not the SPA fallback), then signs up a throwaway user and calls GetProfile over RPC. publish runs it between build and push, so local CI and the runner both gate on it. Verified: passes on suite:latest; an image with wish-farm's icon-180.png removed fails on that file.

