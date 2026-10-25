---
id: sl-mvgy
status: closed
deps: []
links: []
created: 2026-10-25T02:17:20Z
type: bug
priority: 2
assignee: Shane Keulen
---
# habits push is not idempotent: a retried outbox job after the push service accepted it shows the reminder twice; give each push a stable key (reminder slot and day) as the notification tag and the Web Push Topic header


## Notes

**2026-10-25T16:28:41Z**

Each notice now carries a stable tag (NoticeTag, at most 32 URL-safe characters, the Web Push Topic limit): reminder-<day>-<slot> for reminders, 'test' for test pushes. WebPush.request sends it as the Topic header, so the push service replaces a pending duplicate (RFC 8030). The service worker shows it as the notification tag, so a repeat that is already delivered replaces the one on screen. The tag is optional in the stored payload, so outbox rows queued before this still decode. Not verified: whether Apple's push service honours Topic (its docs weren't readable); after the deploy, check the outbox for rejected pushes.
