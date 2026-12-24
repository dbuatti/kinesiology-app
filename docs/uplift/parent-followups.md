# Parent follow-ups — optional polish

Follow-up polish after the main uplift commit `e2e911d6`, covering the
deferred items from the six section reports and the shared reports.

## Parent-session changes

### `src/pages/ClinicalHubPage.tsx`
- [x] Added `upNextLoading` state and a role=status spinner for the "Up next"
  list so it no longer flashes the empty state while the query resolves.
  Recent sessions loading state unchanged.

### App-wide heading type-scale sweep
- [x] Converted all remaining `text-xs` heading elements (`h1`–`h6`) outside
  the delegated follow-up passes:
  - uppercase-tracked eyebrow headings → `text-[10px]` with `tracking-[0.14em]`
    (DebugAppointmentPage, MechanoMasteryModule, BrainstemBreathingReference,
    PreviousSessionSummary, Tcm/Identity/Joint/HeartWall reference headings,
    PreliminarySection, CorrectSection, FnTheory, PrimitiveReflexReference,
    MuscleTestAssistanceCard, ClinicalReasoningModal, MechanoTheoryDrills,
    MechanoreceptiveAssessment, ClientHistoryDropdown, BreathingRecoveryProtocol)
  - non-eyebrow headings → `text-[13px]` (h1–h3) or `text-[11px]` (h4–h5)
    (PracticeNotes, ClientHeatmapTool sections, CTMModal use-case titles,
    SessionWorksheetTemplate, FooterLinks, EmbedSection, IntrinsicMusclesAssessment,
    PrimitiveReflexAssessment, IdentityAlignmentTool, LymphaticAssessment,
    TcmChannelReference, AlignSection, MergeConflictDialog, IdentityShiftingTool)
- [x] Tokenised raw palette heading colours touched by the sweep
  (`text-rose-400` → `text-destructive-strong`, raw indigo/amber heading colours
  → `text-primary-strong` / `text-warning-strong`).
- [x] Final remaining `text-xs` heading in ClientAuditPage "Global preview
  controls" moved to the 10px eyebrow scale.

## Delegated follow-up reports

- `docs/uplift/business-money-followup.md` — ClientAuditPage flat sections +
  shared LoadingState, Marketing SelectGroup/SelectLabel, ClientRow preview clamp.
- `docs/uplift/today-calendar-followup.md` — Timetable chip hierarchy + token
  states, AutoDraftPanel settings disclosure, WeekByWeekOverview warning tokens.
- `docs/uplift/growth-people-followup.md` — WorksheetsPage list, VoiceOnboardingForm,
  ClientHistoryMatrixTab mobile, LimitingBeliefsTool, CranialNerveChallengeTool,
  ProceduresPage.

## Verification (combined)

- [x] `pnpm typecheck` — 0 errors.
- [x] ESLint on all changed `src` files — 0 errors.
- [x] `pnpm build` — succeeds.
- [x] `pnpm test` — 10 files / 62 tests passing.
- [ ] Authenticated browser visual check still not run in this environment.

## Intentional leftovers

- PlanningTool stale hardcoded runway copy ($3,370 / $3,700) — content/finance
  decision, not changed.
- PendingBookingsPanel in `/timetable` is owned by the assistant component set and
  had its visual pass in the Inbox chat already; no further timetable-specific pass.
- WeekByWeekOverview booking dialog keeps its internal client-list scroll.
- ClientHistoryMatrixTab keeps its horizontal matrix scroll on phones (pinned
  Finding column, tighter min widths); a card layout would change interaction.
- CranialNerveChallengeTool keeps approved clinical status colours and true 10px
  uppercase eyebrows.
- PlanningTool / other content-copy decisions remain for Daniele.
