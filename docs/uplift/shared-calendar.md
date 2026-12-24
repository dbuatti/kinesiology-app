# Design uplift — shared components (calendar, badges, home surfaces)

Parent-session follow-up to the six section chats (see the other files in
`docs/uplift/`). These files are shared by more than one section, so they were
left out of the section chats' ownership and handled here.

## Shared component fixes

### `src/components/crm/IntakeStatusBadge.tsx`
- [x] Removed solid `bg-primary text-primary-foreground` complete fill and raw
      `amber-100/amber-700`; now tinted token pairs (`warning/10` +
      `warning-strong`, `primary/10` + `primary-strong`).
- [x] Badge text 10px → 11px, tabular numerals.

### `src/components/crm/ClientLifecycleBadge.tsx`
- [x] `at_risk` moved from `chart-amber` to `warning/10 text-warning-strong border-warning/30`.
- [x] Badge text 11px.

### `src/components/crm/ClientIntakeSummary.tsx`
- [x] De-boxed each section (removed `rounded-xl border bg-muted/30` cards nested
      inside the client overview) into eyebrow heading + hairline dividers.
- [x] Onboarding summary bar de-carded to a plain divided header row.
- [x] Unanswered values `text-muted-foreground/60` → `text-muted-foreground`;
      meta 10px → 11px; "Open form" button on h-9 / 13px scale.

### `src/components/crm/PractitionerGrounding.tsx`
- [x] Removed hardcoded dark-glass styling (`bg-[hsl(238_26%_10%)] text-white`,
      white/indigo/rose raw classes, radial gradient overlay, `shadow-2xl`,
      `text-2xl` headings, uppercase tracked phase text).
- [x] Now uses card/foreground/primary tokens, serif headings at 26px, tinted
      icon tiles, flat bordered progress bar, standard h-9 controls and
      sentence-case labels ("Practitioner grounding", "Start centering",
      "State shifted", "Reset tool").

### `src/components/shared/PageState.tsx`
- [x] `ErrorState` message `text-lg` → `text-[15px]`; retry button `h-10 text-sm`
      → `h-9 text-[13px]`.

## Shared calendar components

### `src/components/crm/CalcomSlotsView.tsx`
- [x] Removed all raw rose/indigo/amber/slate palette classes, `shadow-2xl`,
      `shadow-xl`, `rounded-2xl`, `text-3xl`, `text-xl font-bold uppercase`,
      10px text and `hover:shadow-*` / `hover:-translate-y-1` slop.
- [x] Header stats: sentence case labels, serif 26px tabular numbers, standard
      tinted badges; week-range pills `w` labels, h-9 controls.
- [x] Filters: "Show only available days", "Session type", selects on h-9 /
      13px, advanced panel de-carded into a simple muted panel; error alert
      tokenised (`destructive/10`).
- [x] Day cards: flat bordered cards (no hover lift), serif 18px day names,
      sentence-case "N slots" badge, "Blocked" state on neutral tokens.
- [x] Confirmed sessions: solid indigo rows replaced with `primary/10` tinted
      rows with always-visible icon actions (touch accessible), token hover
      states and aria-labels.
- [x] Available slots on h-9 rounded-lg buttons with subtle hover; "Show less /
      Show N more"; "Block full day" de-emphasised to hover destructive.
- [x] Empty state and all three dialogs (reschedule, book client, choose
      appointment) rebuilt on the shared dialog rhythm: rounded-xl, 13px copy,
      serif 18–20px titles, token tiles, no solid warning fills.
- [x] Removed the `📋` emoji from the copied clipboard text.

### `src/components/crm/BookingsList.tsx`
- [x] Toolbar controls standardised to h-9 / 13px; search input 16px mobile /
      13px desktop; month summary filters on token colours (warning for
      outstanding/unpaid, primary for collected).
- [x] Rows: 13px names, 11px meta, tinted status badges (`Unpaid` on warning),
      sentence-case Voice/Piano chips, no uppercase tracking, smaller flat
      avatar tiles, no hover `pl-6` shift.
- [x] Empty state on serif 18px; dialogs (send payment link, cancel, reschedule)
      rebuilt on rounded-xl / serif titles / h-9 footer buttons; amount 26px.
- [x] Reschedule slot buttons and inputs on 11/13px tokens (no chart-primary
      raw usage), removed `text-sm`/rounded-xl one-offs.

### `src/components/crm/WeeklyTimeGrid.tsx`
- [x] Removed hardcoded shadow `shadow-[0_4px_30px...]`, dark gradient circle in
      `EarningsPanel`, `shadow-lg/xl`, `hover:shadow-xl`, `amber-500` raw classes
      and emoji `⚠`.
- [x] Today highlight moved off rose (`chart-destructive`) to primary tint.
- [x] Earnings panel rebuilt as flat token circle (primary / warning /
      destructive tints), 11px tooltip copy, sentence case, tabular nums,
      wider 28-unit rail to stop the cramped right column.
- [x] Removed nested `overflow-y-auto` max-height scroll so the grid flows with
      the page's single scroll region.
- [x] Grid header, day labels, event blocks and tooltip raised to 11px minimum;
      event text/tooltip tokens aligned; buttons h-9 / 13px.

### `src/components/crm/QuickBookDialog.tsx`
- [x] Rebuilt dialog chrome: rounded-xl, 6-unit padding rhythm, serif title,
      13px copy, h-9 controls.
- [x] All raw `indigo-600` / rose / amber palette classes replaced with primary
      and destructive tokens; removed glow shadows and gradients; sentence case
      across headings/buttons/labels ("Quick book session", "Available days",
      "Session price", "Send onboarding + payment email", "Schedule appointment").
- [x] Date chips, time slots, price options, repeat controls and consent toggle
      moved to 11/13px scale and flat hover states.
- [x] Removed emoji/ellipsis inconsistencies in loading and error copy.

### `src/components/crm/SimpleBookDialog.tsx`
- [x] Replaced all rose (clinical status) accent styling with primary tokens —
      the dialog had been using rose for duration/repeat/time selection.
- [x] Dialog chrome rebuilt (rounded-xl, serif title, 13px copy, h-9 footer),
      student picker, duration/repeat controls, date/time fields and slots on
      the 11/13px type scale.
- [x] Confirmation/error/summary panels tokenised (`destructive`, `warning`,
      `primary`); removed raw red/amber classes and oversized h-12 controls.
- [x] Sentence case ("Confirm booking", "Send onboarding email", "Create
      student", "Lesson type", "Summary").

## Verification

- [x] `pnpm typecheck` — 0 errors after all edits.
- [x] ESLint on the seven changed files — 0 errors (pre-existing `any` and
      fast-refresh warnings only).
- [ ] Browser render check of the calendar shared surfaces — not run in this
      pass; routes `/availability`, `/calendar`, `/timetable` and the booking
      dialogs should be spot-checked at desktop and 390px.

## Left undone

- `PractitionerGrounding` / `BoltTimer` / `CoherenceAssessment` /
  `ClientProgressTab` and worksheet renderers were delegated to a follow-up
  subagent (`docs/uplift/shared-leftovers.md`).
- Authenticated visual checks still missing for `/sessions`, `/appointments`,
  `/appointments/:id/protocols`, `/clients/:id/hub`, `/voice/clients/new` and the
  Launch tab.
- Nothing committed yet.
