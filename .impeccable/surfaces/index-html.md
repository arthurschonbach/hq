---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

# hq · world observability (index.html)

Scope: whole page replaced. Mode: operate. Audience: the owner, phone-first PWA, a few looks a day.
Job: in under ten seconds, know what changed in the world since the last look and whether anything is outside its normal band.
Proof: live public feeds only; every alert shows value, normal band and source; lost sources show as no data.
Constraints: static vanilla ES modules, no build step, offline shell, localStorage last-good data; Inter, dark default + light; single 620px column.

## Direction contract

THESIS: The page is a diff of the world against your last look, not a wall of current values. It refuses the category default of a dashboard grid where every number has equal weight; anything inside its normal band collapses into one quiet "steady" grid.

OWN-WORLD: The incumbent hq world: warm near-black paper (#131311) and warm off-white ink, hairline rules, Inter 400/500 with tabular figures, lowercase voice. State colour only where it carries meaning: amber for warning, red for critical, green for recovered. No cards, no fills, no icons beyond status dots.

STORY: The visitor reads one sentence that says what broke, recovered or appeared since HH:MM, scans the changed rows with was→now values, sees which in-band signals moved most, glances at the steady grid, and only scrolls for the 24h event log and reading when curious.

FIRST VIEWPORT: Header (hq mark, updated time, refresh, theme). Lede sentence at 21px/500, the 'since' anchor time inside it; muted sub-line with time since last look, open alerts and sources reporting. Then 'changed' rows (status dot, title + band/source line, value + was), 'moved most' rows, and the 2-up 'steady' grid, all within one phone screen on a typical day.

FORM: Since your last look, position 7 of my grounded list (round 2), seed:bfb5fd838a700470.

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

## Open decisions
- Normal bands are the owner's judgement, declared in js/config.js and editable there.
