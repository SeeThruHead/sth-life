---
id: hab-4r88
status: closed
deps: []
links: []
created: 2026-10-25T18:34:46Z
type: bug
priority: 2
assignee: Shane Keulen
---
# H3: in the habits table with the editor open, an 80-character name keeps its full width and the short columns wrap; the name should truncate (life-qa report)


## Notes

**2026-10-25T19:11:53Z**

Fixed in components/data/DataTable.ts: the first column's content is clipped at 200px with an ellipsis, and the headers never wrap. Checked by putting an 80-character name into the desk habits table with the editor open: the name truncates, rows stay one line, and no other column wraps (Target 120px still fits 'Every day').
