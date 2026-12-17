---
name: hq
description: world observability, read as a diff against your last look
colors:
  paper: "#131311"
  ink: "#e9e7e0"
  muted: "#8e8d86"
  line: "#262622"
  green: "#4fae7b"
  amber: "#d0a54e"
  red: "#d27466"
  selection: "#3a3a33"
  paper-light: "#fafaf8"
  ink-light: "#1c1c1a"
  muted-light: "#74736c"
  line-light: "#e7e5de"
  green-light: "#1e7e46"
  amber-light: "#93640f"
  red-light: "#b23a32"
  selection-light: "#e4e1d6"
typography:
  display:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "22px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "-0.018em"
    fontFeature: "\"tnum\""
  brand:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\""
  cell:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\""
  label:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.5
  meta:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  under:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "11.5px"
    fontWeight: 400
    fontFeature: "\"tnum\""
  chip:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "10px"
    fontWeight: 500
    letterSpacing: "0.06em"
rounded:
  xs: "2px"
  sm: "4px"
  round: "50%"
spacing:
  hair: "2px"
  cell: "6px"
  meta: "8px"
  row: "10px"
  gap: "12px"
  gutter-phone: "16px"
  gutter: "20px"
  grid-gap: "24px"
  section: "32px"
  verdict: "40px"
  top: "48px"
  footer: "56px"
  bottom: "64px"
components:
  brand-mark:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    size: "15px"
  lede:
    textColor: "{colors.ink}"
    typography: "{typography.display}"
  section-heading:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
  signal-row:
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "10px 0"
  status-dot:
    backgroundColor: "{colors.muted}"
    rounded: "{rounded.round}"
    size: "7px"
  status-dot-warn:
    backgroundColor: "{colors.amber}"
  status-dot-crit:
    backgroundColor: "{colors.red}"
  status-dot-ok:
    backgroundColor: "{colors.green}"
  steady-cell:
    textColor: "{colors.ink}"
    typography: "{typography.cell}"
    padding: "6px 0"
  text-button:
    textColor: "{colors.muted}"
    typography: "{typography.meta}"
    padding: "10px 0"
  text-button-hover:
    textColor: "{colors.ink}"
  theme-toggle:
    textColor: "{colors.muted}"
    rounded: "{rounded.round}"
    size: "28px"
  source-chip:
    textColor: "{colors.muted}"
    typography: "{typography.chip}"
    rounded: "{rounded.sm}"
    padding: "1px 5px"
---

# Design System: hq

## Overview
**Creative North Star: "The Diff Since Your Last Look"**

hq is a status page for the planet, and its visual system exists to make one reading fast: what broke, recovered or appeared since the owner last looked. The page is a sentence first and a table second. A single 22px line states the verdict; everything below it is evidence in quiet rows, ranked by how much it matters, and anything inside its normal band collapses into a compact grid that asks for no attention.

The material is warm, dark paper with warm off-white ink, hairline rules instead of boxes, and one typeface at two weights. Nothing is filled, nothing is lifted, and nothing is coloured unless the colour is a state. Amber, red and green are reserved for warning, critical and recovered; when the world is nominal, the page is almost monochrome, and that silence is itself the reading. The voice is lowercase, terse and factual throughout.

The system rejects the category default of a dashboard grid of equal-weight tiles, cards with fills, decorative iconography, and chart chrome. It also refuses to paper over lost signal: a source that stops answering is drawn as a hollow, dashed state, never as a plausible number.

**Key Characteristics:**
- One 620px column, phone-first, dark by default with a light theme.
- Inter 400/500 only, tabular figures everywhere.
- Hairline separators (1px `line`) are the only structure; no cards, no fills, no shadows.
- State colour appears only on status dots, out-of-band values and service words.
- Lowercase interface copy; proper names keep their case.

## Colors
A warm near-monochrome with three state hues that stay dormant until something leaves its band.

### Neutral
- **Night Paper** (#131311; light: #fafaf8): page background in both themes and the `theme-color` of the installed PWA.
- **Warm Ink** (#e9e7e0; light: #1c1c1a): primary text, values, the lede verb phrase, the brand mark's fill.
- **Quiet Ink** (#8e8d86; light: #74736c): everything secondary: section labels, band and source lines, timestamps, the lede's time anchor and tail, idle controls, the default dot.
- **Hairline** (#262622; light: #e7e5de): row separators, the footer rule, the theme toggle's ring, the source chip's outline.
- **Selection** (#3a3a33; light: #e4e1d6): text selection only.

### State
- **Recovered Green** (#4fae7b; light: #1e7e46): a signal back inside its band, a nominal service dot.
- **Warning Amber** (#d0a54e; light: #93640f): a warning-level breach; also the dotted underline on a stale source.
- **Critical Red** (#d27466; light: #b23a32): a critical breach; also the strike-through on a lost source.

### Named Rules
**The Colour Means State Rule.** Green, amber and red are never decoration, emphasis or brand; if a coloured pixel is on screen, a signal is in that state. Audit test: remove every state, and the page must be monochrome.

**The Silence Is Nominal Rule.** In-band readings render in ink and quiet ink only; a nominal page is calm by construction, not by restraint applied per element.

## Typography
**Body Font:** Inter (with -apple-system, BlinkMacSystemFont, sans-serif), weights 400 and 500 only, `tnum` on the root so every figure lines up. Inter is an owner brand commitment carried from the previous hq, not a default to be swapped.

### Hierarchy
- **Display** (500, 22px, 1.3, -0.018em; 21px under 480px; `text-wrap: balance`, max 30ch): the lede sentence, the page's verdict. One per page.
- **Brand** (500, 15px, -0.01em): the "hq" wordmark beside the monogram.
- **Body** (400, 14px, 1.5): row titles in changed, still open, moved most, log and reading.
- **Cell** (400, 13px): steady grid label and value.
- **Label** (500, 12px): section headings, lowercase; the right-hand qualifier in a heading drops to 400.
- **Meta** (400, 12px): sub-lines (band · source), the lede meta line, service line, text buttons, footer.
- **Under** (400, 11.5px): the small line beneath a value ("was …", a move, "2h ago").
- **Chip** (500, 10px, 0.06em): publisher name on reading rows only.

### Named Rules
**The Two Weights Rule.** 500 marks what to read first (lede, brand, headings); 400 carries everything else. No other weights, no italics.

**The Figures Align Rule.** Every number is tabular; values right-align in their own column so was→now can be compared by eye.

## Layout
A single column, `max-width: 620px`, centred. Body padding is 48px top, 20px sides, 64px bottom (28/16/40 under 480px), each plus the matching `env(safe-area-inset-*)` for the installed app.

The vertical story is fixed: header, verdict (40px above, 30px on phone), then sections each opened by a heading with 32px above and 2px below, ending in the footer 56px down. Rows carry 10px vertical padding; steady cells 6px. Signal rows use a three-column grid (7px dot, flexible title, auto value) with a 12px gap; the steady section is a 2-up grid with a 24px column gap (16px on phone). Wrapping meta lines use small gaps (4px by 14px, 6px by 18px for services).

Breakpoints: `max-width: 480px` tightens padding, the lede and the grid gap; `pointer: coarse` enlarges hit areas (theme toggle to 34px, negative-margin padding on text buttons and filters) without changing the look.

## Elevation & Depth
Flat. There are no shadows and no tonal surface layers; depth is replaced by order and hairlines. The only `box-shadow` in the system is an inset 1.5px ring that draws hollow status dots, which is a stroke, not elevation.

**The No Lift Rule.** Nothing floats above the paper: no cards, no raised panels, no overlays. Grouping comes from a heading and a hairline beneath each row.

## Shapes
Square and open. Rows are bounded only by a 1px bottom hairline. Radii are rare and small: the monogram square and the source chip (4px), the focus outline (2px). Circles are reserved for status dots (7px), the "new" marker (5px) and the theme toggle ring (28px). Hollow dots use a 1.5px inset ring; lost signal uses a 1.5px dashed border.

## Components

### Header
Wordmark and two quiet controls. The brand is a 15px ink square with a 4px radius holding a 10px paper "h", followed by "hq" at 15px/500. On the right, a lowercase "refresh" text button (12px, quiet ink, ink on hover, default cursor when disabled) and the theme toggle: a 28px circle with a hairline ring holding a 15px 1.5px-stroke sun or moon line drawing; hover lifts both the glyph and the ring one step (ink, quiet-ink ring).

### Lede (signature)
The verdict as a sentence. Display type, ink, with the "since HH:MM" anchor and any trailing clause in quiet ink. Beneath it a 12px quiet meta line (last look, alerts open, sources reporting) with an inline underlined "mark as seen" text button, then the service line.

### Service line
The four services as one row of status dots with short names, 12px, quiet ink; a service in warning or critical takes its state colour for both dot and word. Worst state wins.

### Section heading
Two-ended, lowercase: the label at 12px/500 on the left, a qualifier at 12px/400 on the right ("outside normal band", "vs 14:20", a count), both quiet ink.

### Signal row (signature)
Dot · what · value. A 7px status dot, a two-line-clamped title over a 12px quiet sub-line (band · source; alert evidence wraps to two lines instead of truncating), and a right-aligned tabular value over an 11.5px "was …" or move. Out-of-band values take their state colour; recovered values take green. Linked rows underline the title on hover (3px offset, quiet-ink decoration) and dim to 0.6 when pressed. Event rows in the log use the same anatomy with time and "ago" as the value.

### Status dot
Six states, 7px circles: **ok** green, **warn** amber, **crit** red, **info** hollow quiet ring, **pending** hollow ring at 0.6 opacity, **nodata** dashed quiet outline. The only iconography in the content.

### Steady cell
Label left, value right, 13px, separated by a hairline, two per row. Label in quiet ink (ink on hover when linked), value in ink; a lost source's value drops to quiet ink.

### Text button
Bare text, no fill or border: 12px quiet ink, ink on hover. Used for refresh, "show all N", and filters; the pressed filter gets ink plus a 4px-offset quiet underline.

### Reading row
Headline (two-line clamp, muted once visited) over a 12px sub-line led by a source chip: the publisher's name at 10px/500, 0.06em tracking, quiet ink inside a 4px-radius hairline outline. A 5px ink dot marks items new since the last visit, only when some items are not new.

### Source ledger (footer)
A hairline-topped 12px quiet list of every source. Reporting sources are plain; stale sources carry an amber dotted underline; pending ones sit at 0.55 opacity; lost ones are struck through in red.

### Motion
One motion only: a value that changed on refresh settles in over 0.9s (`cubic-bezier(0.16, 1, 0.3, 1)`) from 0.25 opacity and 2px blur. Disabled under `prefers-reduced-motion`.

### Focus
Every control shows a 1px quiet-ink outline, 3px offset, 2px radius on `:focus-visible`.

## Do's and Don'ts

### Do:
- **Do** let the lede sentence carry the verdict at 22px/500 (21px on phone) and keep the time anchor in quiet ink.
- **Do** separate rows with a single 1px hairline (#262622 dark, #e7e5de light) and nothing else.
- **Do** show every alert's value, normal band and source in the row, with the breaching quantity in its state colour.
- **Do** draw lost signal as a dashed hollow dot, a quiet value, or a red strike-through in the source ledger.
- **Do** keep interface copy lowercase and terse; let publisher and instrument names keep their own case.
- **Do** use tabular figures and right-aligned values for anything that can be compared.

### Don't:
- **Don't** use green, amber or red for anything that is not a signal state.
- **Don't** add cards, filled panels, shadows or background tints to group content.
- **Don't** introduce a third weight, a second family, or swap Inter for another face.
- **Don't** add icons to rows or headings; the status dot is the only content glyph, and the sun/moon line drawings live only in the theme toggle.
- **Don't** give in-band readings their own rows or emphasis; they belong in the steady grid.
- **Don't** add motion beyond the single value-settle tick.
