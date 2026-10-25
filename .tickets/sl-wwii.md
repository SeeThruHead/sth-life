---
id: sl-wwii
status: closed
deps: []
links: []
created: 2026-10-25T19:23:28Z
type: bug
priority: 1
assignee: Shane Keulen
---
# Runs on main stop cancelling each other so a busy push day still deploys

suite, budget and bank-feed set cancel-in-progress: true. On 2026-10-25 runs 481 and 488 were cancelled by the next push, and with pushes landing faster than a run takes, nothing reached production (step 2 waited all afternoon). Set it to false: the running run finishes and deploys, newer pushes queue behind it.

