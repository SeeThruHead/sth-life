---
id: sl-astx
status: closed
deps: []
links: []
created: 2026-10-27T19:22:43Z
type: task
priority: 2
assignee: Shane Keulen
parent: sl-xntr
---
# YNAB client reads transactions since a day, memos and split lines included, with an anonymized fixture

Wish Farm needs the plan's transactions to find purchases tagged #wf. GET /plans/{id}/transactions?since_date=, decoding id, date, amount, memo, category_id, deleted, and subtransactions (each with its own memo and category). Capture-fixtures gains the endpoint; anonymize fakes amounts and replaces memos with generic text, keeping some '#wf <wish>' memos so tests have tagged rows.


## Notes

**2026-10-27T19:25:46Z**

YnabClient.transactions(token, plan, sinceDate) reads GET /plans/{id}/transactions?since_date=, with split lines. Capture gets the last 60 days. The anonymizer had a gap: YNAB sends *_formatted and *_currency copies of every amount, and a fresh capture kept them real (the committed fixtures were clean). It now recomputes every *_formatted/*_currency from the faked amount, fakes import_payee_name(_original), flag_name and import_id. A scan of the fixtures against the raw capture found no real amount, name, payee or memo (three equal numbers were coincidences in unrelated fields and server_knowledge).
