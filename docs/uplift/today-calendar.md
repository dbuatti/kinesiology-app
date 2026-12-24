# Design uplift — Today + Calendar

Section: Today dashboard (`/`), Calendar (`/calendar`), Open hours (`/availability`), Timetable (`/timetable`).

## Pages audited

- `/` — `src/pages/app/DashboardPage.tsx`, `src/components/today/TodaySections.tsx`, `src/components/crm/TodayTimeline.tsx`
- `/calendar` — `src/pages/UnifiedCalendarPage.tsx`, `src/components/crm/WeekByWeekOverview.tsx`, `src/components/crm/ShareAvailabilityButton.tsx`, `src/components/crm/CalendarReminderPanel.tsx`
- `/availability` — `src/pages/SchedulePage.tsx` (body is `CalcomSlotsView`, shared)
- `/timetable` — `src/pages/timetable/TimetablePage.tsx`, `src/components/crm/timetable/AutoDraftPanel.tsx`

## Findings

### Readability
- 10px body/chip/legend/tooltip text across the Timetable day cells, legend, forecast, suggestions, Auto-draft client cards and Calendar month grid/tooltip.
- 11.5px timeline block labels (off-scale size).
- Title-case labels in Calendar dialogs, Timetable tabs, Auto-draft controls and Share availability.
- `⚠ OVERWORK` / `⚠ HIGH LOAD` emoji warnings in Week-by-week overview.
- Long client names truncated in Auto-draft picker cards (no wrap).

### Density / de-nesting
- Calendar month view displayed title + time in each narrow chip, clipping both; empty state used a dashed `rounded-3xl` box inside the month card.
- Week-by-week overview used a gradient header, custom rgba drop shadows, and one card per week.
- Calendar reminder panel rendered a `Card` (and three nested bordered stat tiles) inside a dialog.
- Suggestions panel rendered each suggestion as a bordered card with a solid primary button per row.
- Forecast plot wrapped each section in a bordered card.
- Auto-draft picker used a bordered card per client with nested borders, plus two internal `overflow-y-auto` panes (`max-h-[26rem]` and `max-h-[420px]`) fighting the page scroll.
- Auto-draft selected states used `bg-foreground text-background`, and client cards used gradient avatars.

### Layout & chrome
- Timetable legend sat below the tab content instead of above the grid.
- Week-by-week overview forced 5 columns at every width (squashed on phones); header/legend rows did not wrap.
- Calendar month view used raw `amber-*` and `chart-primary` for piano (same hue as kinesiology), and piano was mislabelled in the legend.
- Timetable used solid rose booking chips, solid amber/primary proposal chips, solid amber "Pencil in" / sky "Send email" buttons — violating "one solid primary per view".
- Auto-draft "Read from text"/"Add window" used solid amber/primary fills; `hover:bg-primary/100` bug.
- Self-check modal on Today was a hand-rolled `fixed inset-0` overlay without focus/Escape handling; now uses the shared `Dialog`.

### Other
- Invoice/status tones in Calendar tooltip used raw `amber-100/amber-700` dark variants instead of `warning` tokens.
- Share-availability segmented controls were active-styled amber (warning colour used as accent) and message copy contained an emoji.

## Batches applied

### Batch A — Readability & tokens ✅
- [x] Raised 10px body/chip/tooltip text to 11px (Calendar month grid, tooltip, legend; Timetable day cells, legend, status row, forecast, suggestions, planner; Auto-draft; Week-by-week overlay; Today meta/labels)
- [x] Replaced 11.5px timeline labels with 11px
- [x] Sentence case on tabs, dialog titles, form labels, buttons and share-availability copy
- [x] Removed emoji from UI copy (overwork warnings → lucide `AlertTriangle`; share message)
- [x] Long names wrap instead of truncating in Coming up and Auto-draft cards
- [x] Status/money tones moved to tokens (`warning`, `destructive`, rose/amber status tint pairs) in edited files

### Batch B — De-nesting & density ✅
- [x] Calendar month chips show name only (time stays in tooltip) so names stop clipping
- [x] Calendar empty state de-boxed to a tinted panel
- [x] Forecast sections de-carded
- [x] Suggestions de-boxed into a divided list with outline actions
- [x] Week-by-week overview: removed gradient + rgba shadows; single border per week
- [x] Calendar reminders de-carded inside its dialog; stats strip is one divided row
- [x] Auto-draft: client rows de-boxed, internal scroll panes removed (single page scroll), gradient avatars replaced, selected state uses primary tint
- [x] Auto-draft cadence list no longer nested-scrolls

### Batch C — Layout & chrome ✅
- [x] Timetable legend moved above tabs
- [x] Week-by-week overview stacks to one column on phones, wraps summary/legend rows, today highlighted with primary instead of destructive; removed hover scale
- [x] Timetable: booking/proposal chips tinted instead of solid fills; workflow stepper and primary actions use the single primary accent; header booked badge softened
- [x] Calendar: piano differentiated from kinesiology using chart-amber in legend/grid/tooltip; New booking button/pills standardised; search inputs 16px on mobile
- [x] Share availability segmented controls active state switched from amber to card/foreground
- [x] Today self-check converted to shared Dialog
- [x] Auto-draft primary actions consolidated on the indigo accent; fixed `hover:bg-primary/100`

### Verification
- [x] `pnpm typecheck` — clean (0 errors)
- [x] Browser check on dev server (authenticated): `/` (list, self-check dialog), `/calendar` (list + month), `/timetable` (fortnight + forecast + auto-draft), `/availability` — 0 console errors; desktop 1456×903 and phone 390×844 with no horizontal overflow. Note: concurrent section edits trigger HMR reloads, so tab-level checks were done on the above views; dialogs other than self-check were not exhaustively re-exercised.

## Left undone

- Timetable day cells still use compact single-line chips and some `rounded-full` action chips; a deeper visual hierarchy pass could be done later.
- Remaining raw `rose-*` / `amber-*` tint pairs in older Timetable/Auto-draft status chips match DESIGN's status tint pattern but could be moved to shared semantic helpers.
- Calendar week/list views depend on shared components (`WeeklyTimeGrid`, `BookingsList`) not owned by this section.
- Auto-draft panel still has dense control rows (`Prioritise days`, `Draft horizon`); functional but could be collapsed into a settings disclosure later.
- `text-xs` (12px) remains in some headings/meta; current type scale uses 11/13/15, so a broader type-scale sweep could be done app-wide.

## Shared requests

- `src/components/crm/CalcomSlotsView.tsx` (also used by `WorkflowDebuggerPage`) — main body of `/availability`: title-case labels ("Available Slots", "Upcoming Bookings", "Show only available days", "Open Cal.com"), red "Insta Note" action, solid purple Refresh, nested bordered toolbar; needs the same sentence-case + token pass.
- `src/components/crm/BookingsList.tsx` (also used by `WorkflowDebuggerPage`) — used on `/calendar` List and mobile Month: uppercase `VOICE`/`FNH` badges, row density; should match 11/13px scale.
- `src/components/crm/WeeklyTimeGrid.tsx` (also used by `WorkflowDebuggerPage` + `WeekByWeekOverview`) — `EarningsPanel` right rail is cramped at `w-24` on desktop Calendar; legend/typography pass.
- `src/components/crm/SimpleBookDialog.tsx` (used by `QuickActions`, `VoiceClientsPage`, `WorkflowDebuggerPage`, Calendar) and `src/components/crm/QuickBookDialog.tsx` (used by `ClientAuditPage`, `WorkflowDebuggerPage`, Calendar) — audit for consistent dialog chrome/type scale.
- `src/components/assistant/PendingBookingsPanel.tsx` (components/assistant, excluded) — rendered at the top of `/timetable`; should get the same eyebrow/sentence-case/token pass as the timetable.
