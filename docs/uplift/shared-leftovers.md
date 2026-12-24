# Shared leftovers — ClientProgressTab, worksheets, vitals

Follow-up to `docs/uplift/growth.md` and `docs/uplift/people.md`.
Owned files only:

- `src/components/crm/ClientProgressTab.tsx`
- `src/components/worksheets/**` (`WorksheetUI`, `BusinessStrategyDiagnosticWorksheet`,
  `MoneySecurityFreedomWorksheet`, plus the six WorksheetShell worksheets)
- `src/components/crm/BoltTimer.tsx`
- `src/components/crm/CoherenceAssessment.tsx`
- `src/components/crm/PractitionerVitals.tsx`

## Findings

### ClientProgressTab

- Off-scale headings: `text-2xl` section titles and `text-lg` card titles; `text-xs`
  body/meta; `text-[10px]` uppercase stat labels and badges; `font-bold` throughout.
- Solid primary / chart-primary icon tiles and solid `bg-primary` / `bg-destructive`
  badges (DESIGN reserves solid fills for the single primary button); `shadow-sm`,
  `shadow-lg`, `rounded-3xl`, nested `bg-muted/30` card headers and bordered
  sub-cards inside cards.
- The "Case strategy" card was a solid indigo block with white/10 nested panels and
  a 120px watermark icon (the dark card flagged in `AUDIT.md`).
- Low-contrast `text-muted-foreground/60` (`—` BOLT fallback and empty-state copy);
  `space-y-12` and `gap-8` spacing; heavy `border-2` empty state.
- No `tabular-nums` on stat values.

### Worksheets

- `src/components/worksheets/**` had already received the Dec 16 uplift (`680569ba`):
  `WorksheetUI` shell, readable fields, tokens, sentence-case buttons.
- Residual issues found in the two long-form worksheets:
  - Title-case / ALL-CAPS headings and labels: `Before You Begin`, `The Root Belief`,
    `A Truer, Kinder Version`, `This Week`, `What This Tells You`,
    `PROMPT — Copy this`, `Copy All Answers`, `+ Add Row`, `Copied!`, and
    `SIGNS YOU'RE WAITING` / `INTERNAL` / `EXTERNAL` group data.
  - Off-scale `text-sm` / `text-xs` / `text-lg` body and display copy; `font-bold`.
  - 13px inputs/textareas/selects on mobile (iOS zoom on focus).
  - Cramped multi-column tables on phones: the 3-column program builder and
    12-column outreach log collapsed into unreadable slivers; 2-column number rows
    did not stack; the 10-point rating scale overflowed beside its label.
  - `text-success` (green in light mode via `--success-strong`) used on the coherence
    ideal range in `CoherenceAssessment`; `WorksheetUI` page title used `27px`.
  - `p-8` reflection panels; `text-primary/30` oversized 48px empty-state icons.

### BoltTimer / CoherenceAssessment / PractitionerVitals

- `BoltTimer`: `text-[10px]` instructions and uppercase 10px status word; `text-2xl`
  timer readout; `rounded-md` / `h-10` controls; arbitrary
  `hover:bg-[hsl(var(--primary-hover))]`; solid `bg-success` Save and solid
  `bg-destructive` Stop; `text-success-strong` (green in light mode).
- `CoherenceAssessment`: `shadow-sm` + `hover:shadow-md`, `text-sm` headings/meta,
  bordered boxes inside its own collapsible (cards-in-cards), `h-10` controls,
  `bg-success/10` / `bg-success/50`, solid destructive/pill badge, `animate-bounce`
  on the breath icon, `text-muted-foreground/50` fallback, `text-[10px]` date.
- `PractitionerVitals`: Growth pass already moved it to the plain `bg-card`
  container; only residual issues were solid `bg-primary` result tiles and a nested
  `CoherenceAssessment` card (`flat` not passed).

## Batches applied

### Batch A — Readability, tokens & sentence case ✅

- [x] ClientProgressTab: section headings on `text-[15px]` / card titles on
      `text-[13px] font-semibold tracking-tight`; body 12–13px; values 18px
      `tabular-nums`; muted text normalised (no `/50–/70` on content); sentence-case
      labels (Latest BOLT score, Neurological resolution, Clinical alerts, etc.).
- [x] ClientProgressTab: one indigo accent — tinted `bg-primary/10` icon tiles,
      tinted primary/destructive badges and alerts, chart ticks 11px, semantic
      chart strokes unchanged.
- [x] Worksheets: all two long-form worksheet headings, buttons and group labels
      moved to sentence case; body copy on the 12–13px scale; input/textarea/select
      sizes `text-[16px] md:text-[13px]` (iOS zoom rule); `WorksheetUI` title on
      the 26px page-title step.
- [x] BoltTimer: 12px instructions, 11px sentence-case score pill, 18px
      `tabular-nums` readout, tinted primary/warning tokens (no green), default
      primary buttons on `h-9 rounded-lg`.
- [x] CoherenceAssessment: 12–13px copy, 18px `tabular-nums` timers/ratio,
      tinted primary/destructive badges, `animate-pulse` instead of bounce,
      13/16px inputs, `p-4 sm:p-5` content.
- [x] PractitionerVitals: result tiles use `bg-primary/15 text-primary-strong`
      (no solid primary fill); passes `flat` to CoherenceAssessment.

### Batch B — De-nesting & density ✅

- [x] ClientProgressTab: removed `rounded-3xl`, `shadow-sm/lg`, tinted card headers
      and nested stat boxes (now hairline-divided rows); alert rows on `rounded-lg`;
      Case strategy rebuilt as a normal `bg-card` card with hairline sections and no
      watermark; Neuro integration rows de-boxed to hairline rows; spacing
      `space-y-8` / `gap-6`; empty state compact and border-1.
- [x] ClientProgressTab: quick-assessment bar flattened to `rounded-xl` with
      `h-9` tinted-outline buttons.
- [x] Worksheets: 3-column program builder restructured so each column stacks
      label + textarea (stacks on phones); 12-column outreach log stacks to
      full-width fields below `sm` with the header hidden; 2-column number rows
      stack below `sm`; rating rows wrap below `sm`; tracker rows de-boxed to
      `rounded-lg bg-muted/40`; reflection panels `p-5 sm:p-6`.
- [x] CoherenceAssessment: heart/breath control groups de-boxed to flat
      `bg-muted/40` panels; outer card flat (`border-border/60`, no hover shadow).
- [x] Worksheets: removed unused `WorksheetCheck` imports (lint clean).

### Batch C — Layout & chrome ✅

- [x] Worksheets: empty state copy "Select a section to begin" (nav is horizontal
      on phones); buttons/inputs aligned to `h-9` / `h-8` and `rounded-lg`;
      `Add row` / `Copy all answers` / `Copied` chrome consistent across both
      long-form worksheets.
- [x] Kept print-safety intact: no changes to `@media print` rules, `overflow-y-auto`
      panes, or page-break helpers; the full-screen worksheet layout and its
      internal scroll panes were left as-is because the parent wrapper
      (`WorksheetsPage.tsx`, `h-full min-h-0 overflow-hidden`) is outside this
      file scope and the global print CSS resets `overflow-y-auto`.

## Verification

- [x] `pnpm typecheck` — passes with 0 errors.
- [x] ESLint on all owned/edited files — 0 errors (only pre-existing `any` and
      react-refresh warnings).
- [ ] Browser visual check not performed in this subagent (no authenticated browser
      session); changes are class/markup only, verified by typecheck + lint.

## Left undone / notes for the parent session

- **Single scroll region in worksheets:** fixed by the parent session after this
  report — `WorksheetsPage` no longer wraps the selected worksheet in a fixed
  `h-full min-h-0 overflow-hidden` box, and `WorksheetShell`, the two long-form
  worksheets and `InteractiveIntentionWorksheet` no longer own their own vertical
  scroll panes. Worksheet content now scrolls in `#main-scroll-container`.
- **`CoherenceAssessment` `appointmentId === "temp"` trigger:** fixed by the parent
  session — the `hidden` class keyed on `appointmentId === "temp"` was removed, so
  the collapsible opens in `PractitionerVitals` and `QuickAssessmentModal` (both
  pass their own `onSave`). `QuickAssessmentModal` chrome was also tokenised
  during the fix.
- **`--success-strong` token:** fixed by the parent session after this report —
  light-mode `--success-strong` is now `243 58% 34%` (indigo), matching `--success`
  and removing the last green token outside the deliberate `--status-cleared` pair.
- **`PractitionerGrounding`** (from `growth.md` shared requests) was tokenised by
  the parent session; see `shared-calendar.md`.
- Worksheet list page (`WorksheetsPage.tsx`) and `InteractiveIntentionWorksheet`
  were not touched (outside ownership).
- No new tokens were needed.
