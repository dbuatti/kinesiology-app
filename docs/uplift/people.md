# People section — design audit & uplift

Section routes: `/clients` (People), `/clients/:id` (Client detail),
`/clients/:id/hub`, `/clients/:id/log`, `/voice/clients/new`.

## Pages audited

- `src/pages/ClientsPage.tsx` (+ `ClientTableView`, `ClientGridView`)
- `src/pages/ClientDetailPage.tsx` (+ `ClientProfileCard`, `ClientAppointmentCard`,
  `ClientHistoryMatrixTab`, `ClientGridSummaryTab`, `ClientAssistantTab`)
- `src/pages/ClientHubPage.tsx`
- `src/pages/ClientLogPage.tsx` (+ `ClientLogView`)
- `src/pages/VoiceNewClientPage.tsx` (+ `TranscriptOnboarding`)

Ownership confirmed by import graph: every component edited above is imported
only by these pages (or by each other). Shared-with-other-sections components
were left untouched and are listed under Shared requests below.

## Findings

### Readability
- 10px status words, badges and counts used as body content in the detail,
  table, grid, matrix and log views (status/Cleared/corrected/Linked/Complete,
  row dates, target rates, lesson amounts, activity dots). Raised to 11–13px;
  true section eyebrows kept at 10px uppercase `tracking-[0.14em]`.
- ALL CAPS status words and headings: `INHIBITED`-style status badges, "On
  Hold" / "Complete" / "Linked" / "Latest" / "Upcoming" / "Cancelled" rendered
  uppercase via `uppercase tracking-[0.14em]`, card headings like "Session
  History Matrix", "Session Notes", "Contact & Background", "How X
  communicates". Converted to sentence case.
- Low-contrast meta: many `text-muted-foreground/50–/70` values on
  ClientDetailPage, ClientLogView, matrix and cards failed the 4.5:1 target;
  normalised to `text-muted-foreground`.
- Client names were sans-serif (and `text-lg`/`text-2xl` off-scale) in the grid
  card, profile card and appointment card; moved to Newsreader serif per
  DESIGN.md and snapped to the 15/18/20px display steps.
- Mixed body sizes (12/14/15/18/24/30px) inside detail cards; normalised to the
  DESIGN type scale (11 meta · 13 body · 15/18 display) where touched.

### Density & de-nesting
- `ClientGridView`: two bordered/tinted stat boxes inside each card (cards in
  cards), and the "Sessions" stat duplicated the top-right badge. Replaced with
  a plain hairline-separated two-column meta strip. Card hover moved from
  `shadow-md + -translate-y-0.5` (dashboard slop) to a border tint. Long names
  now wrap (`break-words`) instead of truncating.
- `ClientGridSummaryTab`: oversized gradient banner + sub-cards inside the
  outer card. Gradient removed, header reduced to the 15px card-title scale,
  rows rebuilt as hairline-divided plain rows.
- `ClientHistoryMatrixTab`: gradient banner removed, header reduced to the
  card-title scale, stats wrap cleanly on phones (4-up grid instead of an
  overflowing row with orphan dividers). "Unsure" cell moved from raw
  `yellow-*` palette to `warning` tokens.
- `ClientDetailPage`: Voice Studio lesson rows were bordered mini-cards inside a
  card → plain hairline-divided rows; Contact log entries de-boxed to
  hairline rows; static Contact & background rows lost their false
  `hover:bg-muted` affordance; Clinical profile section heading reduced from a
  second 26px page-title (with a solid primary tile) to an 18px section
  heading with a tinted tile.
- `ClientProfileCard`: removed the radial gradient cover and indigo gradient
  avatar (banned purple/indigo gradient) for a muted band + tinted initials
  tile; the always-on "No pronouns set" placeholder is now hidden when unset.
- `ClientAssistantTab`: removed the uppercase card title, fixed a fixed-width
  select that crowded mobile, tidied the character counter/button row.
- `ClientLogView`: cranial-nerve stim names no longer `line-clamp-2`
  (wrap instead); corrections/pathways summary count badges changed from solid
  coloured fills with `text-white` to tinted/neutral pills.
- `ClientAppointmentCard`: solid primary "Generate link" and solid active Grid
  summary toggle → outline/primary-tinted controls; serif name; tighter
  padding.

### Layout & chrome
- `ClientsPage`: toolbar control heights unified at `h-9` (search, status
  pills, practice select, sort select, view toggle); status filter now uses the
  DESIGN pill-toggle pattern (`rounded-full border`, primary tint active);
  single-row toolbar now engages at `xl` instead of `2xl` (was stacking three
  rows at 1440px); section gap tightened from 32px to 24px.
- `ClientDetailPage`: the page's single solid-primary button is now "Log BOLT";
  Next session "Open session" and the Appointments tab "Book session" are
  outline; "Generate link" in `ClientAppointmentCard` is primary-tinted outline.
  Tab strip uses the segmented-control spec (`bg-muted/60 p-1 rounded-xl`,
  `h-8 text-[12px]`), icon-only mobile tabs keep their accessible names via
  `sr-only sm:not-sr-only`, margin tightened to `mb-6`. Edit/booking/contact
  dialogs share one chrome (rounded-2xl, `p-5 sm:p-6`, serif `text-xl` title);
  dropdown items slimmed to `py-2 px-3 rounded-lg text-[13px]`; Notion
  icon-only button gained `aria-label`; "Edit client profile" etc. sentence
  case.
- `ClientHubPage`: AI chat / Email thread toggle moved to the DESIGN segmented
  pattern, sentence case, `aria-pressed` and a named group; header buttons
  sized `h-9 rounded-lg text-[13px]`.
- `ClientTableView`: onboarding-email action hover changed from amber
  (reserved for hypertonic/due) to primary tint; activity dots moved from
  amber to indigo opacity tiers; "View profile" sentence case.
- `VoiceNewClientPage` / `TranscriptOnboarding`: spacing tightened, serif
  name, controls at 13px desktop / 16px mobile (iOS zoom rule).
- Empty state added for the Appointments tab when a client has no sessions;
  contact log empty copy given normal contrast.

## Batches applied

### Batch A — Readability
- [x] Font-size floor & token scale across People section (10px content → 11–13px)
- [x] Eyebrow diet: uppercase removed from status words, buttons, badges and headings
- [x] Low-contrast muted text (`/50–/70`) → `text-muted-foreground`
- [x] Client names in Newsreader serif; dates/numbers tabular

### Batch B — De-nesting & density
- [x] ClientGridView stat boxes removed (no cards-in-cards); duplicate stat kept once
- [x] ClientGridSummaryTab gradient header removed; nested row cards → divided rows
- [x] ClientHistoryMatrixTab gradient header removed; mobile stats no longer overflow
- [x] ClientDetailPage Voice Studio / Contact log rows de-boxed; hover affordance fixed
- [x] ClientProfileCard gradient removed; empty pronoun line hidden
- [x] ClientLogView clamps removed; solid coloured count badges → tints

### Batch C — Layout & chrome
- [x] ClientsPage toolbar heights unified; pill toggles; `xl` single row
- [x] ClientDetailPage one solid primary per view; segmented tabs + a11y labels; dialog/dropdown chrome
- [x] ClientHubPage segmented toggle + sentence case + aria-pressed
- [x] ClientAssistantTab responsive layout & sentence case
- [x] ClientAppointmentCard / ClientTableView control & hover consistency
- [x] VoiceNewClientPage / TranscriptOnboarding spacing + mobile input sizing

### Verification
- [x] `pnpm typecheck` — clean (0 errors)
- [x] ESLint on all edited files — clean (only pre-existing `any` warnings)
- [x] Browser render check (dev server on port 8093, stopped after use) at
      1440×900 and 390×844 using fixtures for the list/table/grid, profile,
  appointment card, history matrix, grid summary and log views — no console
  errors beyond the pre-existing React Router v7 future-flag warnings.
  `/clients` and `/clients/:id` checked via a stubbed-data harness; the harness
  files were removed after checks. `/clients/:id/hub` and `/voice/clients/new`
  only verified as logged-out redirects to `/login` with no console errors
  (no auth credentials available in the agent browser).

## Left undone
- Authenticated browser check of `/clients/:id/hub` and `/voice/clients/new`
  was not possible without login credentials; changes there are small class
  and markup edits verified by typecheck + lint and by fixture render of the
  shared `TranscriptOnboarding` / card components where possible.
- `ClientProgressTab` and `ClientIntakeSummary` (shared, not owned) were not
  audited beyond the rendered intake summary on the detail page.
- `VoiceOnboardingForm` (shared with `/voice/clients`) was not edited.
- History matrix horizontal scroll on mobile is inherent to the matrix table;
  only the sticky "Finding" column is visible at 390px.

## Shared requests
- **`IntakeStatusBadge`** (`src/components/crm/IntakeStatusBadge.tsx`, shared
  with appointment pages via `ClientIntakeSummary`): at 100% it renders a solid
  `bg-primary text-primary-foreground` badge, and below 50% uses raw
  `amber-100/amber-700` palette classes. DESIGN reserves solid fills for the
  one primary button and asks for tinted badges with tokens — switch to
  `bg-primary/10 text-primary-strong` and `bg-warning/10 text-warning-strong`.
- **`ClientLifecycleBadge`** (`src/components/crm/ClientLifecycleBadge.tsx`,
  used by Follow-up, ClientSnapshotPanel and our views): `at_risk` uses
  `bg-chart-amber/10 text-chart-amber`; the `warning` token pair
  (`bg-warning/10 text-warning-strong`) matches DESIGN's hypertonic/amber
  status treatment and passes contrast better.
- **`ClientIntakeSummary`** (`src/components/crm/ClientIntakeSummary.tsx`,
  shared with session pages): sections are bordered `rounded-xl` cards nested
  inside the client-overview card (cards-in-cards) and unanswered values use
  `text-muted-foreground/60`. Suggest de-boxing sections to headings +
  dividers and using `text-muted-foreground`.
- **`ClientProgressTab`** (`src/components/crm/ClientProgressTab.tsx`, shared
  with SelfPracticePage): outside this section's edit scope; still uses
  `text-sm`/`text-lg` card headings and multi-layer cards — worth the same
  readability/density pass in a follow-up.
- **`NewInfoBadge`** (shared): badge sizing/colour not audited here; confirm
  it uses 11px meta and primary tint.
- No new colour, spacing or typography tokens were needed; everything used
  existing DESIGN.md tokens and Tailwind steps.
