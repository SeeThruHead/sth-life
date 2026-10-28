---
id: sl-fh9z
status: closed
deps: []
links: []
created: 2026-10-28T02:30:57Z
type: feature
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# A wish can start on a date: it gets nothing before then (FHSA 2027 from Jan 1 2027)

FHSA 2027/2028/2029 have deadlines, so the timeline sets money aside for them from today. A wish gets an optional startsOn: before it, neither its deadline set-aside nor the payday shares give it anything. AddWish/ChangeWish take it (clearStartsOn to clear), Setup's wish editor has 'Starts on'. Then set FHSA 2027/28/29 to start Jan 1 of their year.


## Notes

**2026-10-28T02:35:13Z**

Wish.startsOn: before it the wish isn't in the payday queue at all (Timeline.ready), so neither the deadline spread nor the shares give it anything; from then its deadline is spread over the paydays left. AddWish/ChangeWish startsOn and clearStartsOn; Setup wish editor 'Starts later' + 'Starts on'.
