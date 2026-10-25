---
id: hab-2ueh
status: closed
deps: []
links: []
created: 2026-10-25T18:34:46Z
type: bug
priority: 2
assignee: Shane Keulen
---
# H2: on a day before a habit's tracked-since, Today lists it but counts it '0 of 0' and a tap makes it '1 of 1'; hide it on those days or count it properly (life-qa report)


## Notes

**2026-10-25T18:59:12Z**

Fixed by counting it properly rather than hiding it, since logging a day before tracked-since deliberately moves tracking back to that day (backfill): the row stays, with the note 'Before tracking began · logging starts it here' (progress now carries tracked, false when the day is Untracked), and the day header's done-of-due pill is left out when nothing is due, so '0 of 0' never shows.
