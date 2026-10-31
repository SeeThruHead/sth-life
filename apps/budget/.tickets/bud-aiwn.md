---
id: bud-aiwn
status: in_progress
deps: []
links: []
created: 2026-10-31T02:30:22Z
type: feature
priority: 2
assignee: Shane Keulen
parent: bud-27dj
tags: [needs-shane]
---
# Enter scheduled transactions automatically on their date

Schedules are entered at once when saved for a date already passed, and by hand with Enter now. YNAB also enters each scheduled transaction on its date without anyone opening the app (needing approval). Add a daily server job per person that enters what is due (Schedule.entriesDue already computes it) and marks those as needing approval.


## Notes

**2026-10-31T04:10:19Z**

Question for Shane before building. Option A, server job: an hourly job on the server enters every schedule that's due, for everyone, even when no device is open, so Wish Farm and agents see them right away. Needs a way to list everyone with a budget (nothing lists people today) and must skip budgets that are a YNAB copy, since YNAB enters those itself and the copy brings them over. Option B, on open: whenever a device opens or refreshes the budget it enters what has come due, dated on their due dates. Simpler; the same dates in the end; nothing appears until someone opens Budget. Also: YNAB marks auto-entered transactions as needing approval with an Approve button; Budget records them unapproved but has no approve control on screen yet. Show that now, or later? End-to-end can't wait for a day to pass, so the 'date passes' part is proven by server tests with a controlled clock either way.
