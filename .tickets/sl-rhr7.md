---
id: sl-rhr7
status: closed
deps: []
links: []
created: 2026-10-28T22:34:56Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-e0az
---
# Internal calls between units: peer addresses and an internal key from the runner, an internal RPC path refused without the key, a person name across units


## Notes

**2026-10-28T22:37:51Z**

framework/Internal.ts: serve(group, handlers) mounts Effect RPC at /internal/rpc behind a header check against SUITE_INTERNAL_KEY (401 otherwise); client(peer, group) reads SUITE_PEERS and sends the key; personOf(app, subject) names a person across units (Pocket ID subject as is, password subjects prefixed with the app, isShared false). Runner gives every unit SUITE_INTERNAL_KEY (SUITE_INTERNAL_KEY from the environment, else 32 random bytes per start) and SUITE_PEERS (name=http://127.0.0.1:port for each enabled unit).
