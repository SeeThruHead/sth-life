---
id: bud-zom9
status: in_progress
deps: []
links: []
created: 2026-10-25T16:30:20Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-i4ls
---
# Payees: an LLM-assisted pass that suggests likely duplicate payees to merge (TIMS #1234 and Tim Hortons), Shane accepts or rejects each, accepted ones become v1.PayeesMerged


## Notes

**2026-10-25T18:17:29Z**

2026-10-25: pure part done in domains/transactions/PayeeMatching.ts. Names are compared after cleaning (case, store numbers like #1234 or *2K3, long digit runs, .com/.ca endings, punctuation); the same cleaned name is a certain match, and a name made of all of a shorter one plus more words (at least 4 letters shared) is likely. The most used payee is kept. promptFor asks the AI about the likely ones by name and id; the Answer schema checks its JSON, and confirmed takes only answers about payees that were asked. A property test checks no payee is suggested twice. Still to do once framework step 3 lands: the outbox job that calls the AI, and the screen where Shane accepts or rejects each suggestion (accepting commits v1.PayeesMerged).
