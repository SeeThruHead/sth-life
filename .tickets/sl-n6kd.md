---
id: sl-n6kd
status: closed
deps: []
links: []
created: 2026-10-24T16:50:56Z
type: feature
priority: 1
assignee: Shane Keulen
---
# CI skips the build when the image for the commit already exists; scripts/ci/local runs the same check and publish from a dev machine

Builds move off the Gitea runner's VM (whose NVMe can't take 160 builds a day). scripts/ci/image-exists probes the registry for IMAGE:sha; the wish-farm workflow skips Dagger and publish when it's there and goes straight to deploy. scripts/ci/local runs check + publish here with a package-scoped token in ~/.config/sth-life/registry-token. Follow-ups: moon remote cache (bazel-remote on ubuntu-docker, moon 2.6 supports grpc), and the same probe for any future app that publishes.


## Notes

**2026-10-25T16:32:49Z**

Verified 2026-10-25: suite.yml probes the registry (scripts/ci/image-exists) and skips the check and publish when the image exists; scripts/ci/local runs the same check and publish here (run 428 for cd6c759 went straight to deploy in 7 s). The moon remote cache follow-up is live (moon-cache.sthloc.vip). Local CI from a worktree is fixed under sl-y2t0.
