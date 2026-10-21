---
id: bud-qa8v
status: closed
deps: []
links: []
created: 2026-10-21T05:23:10Z
type: task
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Repo, tooling, agent docs and CI on Gitea


## Notes

**2026-10-21T05:26:57Z**

Repo sth/budget on Gitea, first CI run green (a141713). Secret REGISTRY_TOKEN = Gitea token budget-ci (write:package, write:repository). The temporary budget-setup token used to create the repo was deleted (Gitea DB row; the API needs a password to delete tokens).
