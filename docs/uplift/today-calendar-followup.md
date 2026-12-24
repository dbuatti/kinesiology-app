# Design uplift follow-up — Timetable / Auto-draft (today-calendar)

Follow-up to `docs/uplift/today-calendar.md` open items. Scope: only
`src/pages/timetable/TimetablePage.tsx`,
`src/components/crm/timetable/AutoDraftPanel.tsx` and
`src/components/crm/WeekByWeekOverview.tsx`. No data, handlers, defaults,
routes, schema or Supabase logic changed.

## Batch D — Timetable day-cell hierarchy & tokens ✅

### `src/pages/timetable/TimetablePage.tsx`
- [x] Day cells now use two-line `rounded-lg` chips instead of single-line
      `truncate` chips: icon + 11px tabular time on the first row, 13px
      semibold name wrapping with `break-words` on the second. Chips keep
      their click handlers/title attributes and `stopPropagation`.
- [x] State language moved to tokens and made distinct:
      booked/real booking = `destructive` tint (rose family, already the
      page's booking hue) with User/Music glyph; proposed = `warning` tint
      with `PenLine`; suggested/draft = `primary` tint, with unsaved drafts
      dashed and labelled "Draft" (`Sparkles`); confirmed = `primary` tint
      with check; iCloud busy events = neutral bordered card chip with
      `CalendarDays` and "All day" meta; blocked = muted `Ban`.
- [x] Day-cell container `OPEN` hover, `BOOKED` tint, state dot and legend
      now use `primary-strong` / `destructive-strong` / `warning` tokens
      instead of raw `rose-*` / `amber-*` / `chart-*` hues. Legend adds a
      dashed "Draft" swatch to match the chips.
- [x] Header summary badges tokenised (`primary`, `destructive`, `muted`);
      error alerts moved from raw `bg-rose-50 border-rose-100` to
      `bg-destructive/10 border-destructive/20 text-destructive-strong`.
- [x] Workflow stepper converted from `rounded-full` solid primary to
      `rounded-lg` tinted segments (active `primary/15`, done `primary/10`);
      stepper, dialog footer and action buttons standardised on `rounded-lg`.
- [x] Appointment detail avatar: removed solid `text-white` + inline
      `hsl(var(--chart-primary))` style → tinted `rounded-xl` primary tile.
      Cancel-booking trigger softened to outline destructive so each dialog
      keeps a single solid destructive/primary action.
- [x] Type scale: category selection summary chips `rounded-md` 11px
      tabular; PlannerBar labels → 10px uppercase tracked eyebrows; detail
      dialog field labels → 11px meta, values → 13px/15px; helper/error copy
      11–13px; textareas/search/date inputs 16px on phones / 13px at `md:`.
- [x] Legend now sits above the tabs (unchanged from Batch C); grid stays a
      responsive 7-col schedule without introducing page-level horizontal
      scroll. No `overflow-y-auto` added.

### `src/components/crm/timetable/AutoDraftPanel.tsx`
- [x] Secondary controls ("Batch same type together", "Fortnightly if full",
      draft horizon 2/4/8/12w, "Prioritise days", open-slot supply strip)
      collapsed into a Radix `Collapsible` disclosure ("Draft settings") with
      `aria-expanded` trigger and chevron. Defaults, state and handlers
      unchanged; closed by default, all settings reachable in one click.
- [x] Summary in the trigger shows current grouping, horizon and preferred
      days (hidden on phones to avoid truncation).
- [x] Removed raw `rose-*` / `amber-*` leftovers: weekday chips now use muted
      (weekends) / primary tint (weekdays) instead of decorative rose/amber;
      away toggle, delete-set, selected-chip remove hover, and away controls
      use `destructive` tokens; "No next"/`Last`/`Next` selector chips use
      `muted` / `primary` / `warning` tokens.
- [x] Interactive chips/controls standardised on `rounded-lg` (availability
      and day/length/service/buffer toggles, window chips, Save current,
      Read from text, Add window, selected-client chips, result action chips,
      cadence picker). Badges/pills stay `rounded-full`; meta/status summary
      chips use `rounded-md`.
- [x] Results "Pencil in all" switched from solid primary to outline
      primary-tint so the sticky Generate button is the one solid primary in
      the panel.
- [x] Type scale: 10px tracked eyebrow for "Client cadence check" and
      existing "Where to open up"/"Couldn't place"; 11px meta, 13px names
      and body; 12px compact result buttons; inputs/textareas 16px mobile /
      13px desktop; `tabular-nums` on counts, times and open-slot chips.
- [x] Accessibility: added `aria-label` to icon-only buttons (delete saved
      set, availability toggle, away toggle, remove availability window) and
      `aria-expanded` / `aria-pressed` on disclosure, away editor, no-history
      toggle and segmented toggles; fixed cadence picker selected sub-label
      contrast (`text-background/70` → `text-primary-strong/70`).

### `src/components/crm/WeekByWeekOverview.tsx`
- [x] Raw `text-amber-500` / `bg-amber-500/60` overwork and 20h markers moved
      to `text-warning-strong` / `bg-warning/60`; >=25h `text-destructive` →
      `text-destructive-strong`.
- [x] Light type-scale pass only (calendar pass kept intact): 13px section
      headings, 15px tabular day numbers, 11px meta/labels; slot chip client
      names raised to 13px and wrap instead of truncating; tooltip title 13px.
- [x] Sentence case: "Book session" (button), "Voice lesson"/"FNH session"
      fallbacks; booking dialog icon tile changed from solid primary to
      tinted primary tile; Book button standardised to `h-9 rounded-lg`;
      client picker rows use `aria-pressed`, `rounded-lg` and hover tokens.

## Verification
- [x] `pnpm typecheck` — 0 errors.
- [x] ESLint on the three edited files — 0 errors (pre-existing `any`
      warnings only in `WeekByWeekOverview.tsx`).
- [ ] Browser visual re-check of `/timetable` (fortnight, forecast,
      auto-draft settings disclosure) at desktop and ~390px — not run in this
      pass; dev server spot-check recommended.

## Left undone / intentional
- `PendingBookingsPanel` (rendered above `/timetable`) lives outside this
  ownership and still needs the shared assistant eyebrow/sentence-case pass
  (already listed in `today-calendar.md`).
- `WeekByWeekOverview`'s booking dialog still has an internal `max-h-64
  overflow-y-auto` client list; left as-is because it predates this pass and
  touches booking interaction, not part of the requested visual sweep.
- No horizontal-scroll week grid exists in these files; no scroll container
  was introduced or removed.
- Nothing committed (uncommitted for parent review).
