# Growth + People follow-up — worksheets list, voice onboarding, matrix, belief tool, cranial challenge, procedures

Follow-up to `docs/uplift/growth.md`, `docs/uplift/people.md` and
`docs/uplift/shared-leftovers.md`. Owned files only:

- `src/pages/WorksheetsPage.tsx`
- `src/components/crm/VoiceOnboardingForm.tsx`
- `src/components/crm/ClientHistoryMatrixTab.tsx`
- `src/components/crm/LimitingBeliefsTool.tsx`
- `src/components/crm/CranialNerveChallengeTool.tsx`
- `src/pages/ProceduresPage.tsx`

## Findings

### WorksheetsPage (list view)
- Page header spacing used `mb-7` (off the 4px scale) and group labels were
  11px uppercase tracked at `muted-foreground/70`; `Personal Growth` was title
  case.
- Card icon tiles used 18px lucide icons (DESIGN range 11–16px) and cards had
  no explicit focus-visible ring.
- The existing outer-scroll fix (no nested `overflow-y-auto` pane) was intact
  and left untouched.

### VoiceOnboardingForm (shared with `/voice/clients/new`)
- Still on the pre-uplift look: `h-12 rounded-2xl` inputs/buttons, `text-sm`
  inputs (iOS zoom on phones), rose/red submit and success chrome
  (`bg-rose-500`, `bg-rose-50`, `text-rose-500`, `shadow-lg shadow-rose-500/20`),
  title-case labels/headings (`Full Name`, `Phone Number`, `Onboarding Notes`,
  `Student Onboarded!`, `Add Another Student`), `text-2xl font-bold` success
  heading, and a solid primary + solid rose pair in the success state.
- Lesson type used two solid/outline buttons instead of the DESIGN segmented
  control.

### ClientHistoryMatrixTab
- `Table` primitive already wraps its `<table>` in its own `overflow-auto`
  div, so the extra outer `overflow-x-auto` wrappers around both tables were
  nested horizontal scroll containers.
- Matrix `min-w-[640px]` and a 220px sticky Finding column left only ~170px
  for sessions at 390px; row names were `whitespace-nowrap` so long finding
  names forced extra width instead of wrapping.
- TableHead primitive defaults to 11px uppercase tracked at
  `muted-foreground/70`; column headers (`Finding`, `Date`, `Notes`, `Goal`,
  `North Star`, `Next Session Note`) inherited that and were title case.
- 10px session year, legend glyphs and `/50` muted placeholders were below the
  readability floor / contrast target.

### LimitingBeliefsTool
- Step cards were `rounded-2xl p-5 sm:p-6`; several bordered boxes were nested
  inside the step card (detective sequence, identity answer panel, permission
  note panel, each of the four check questions, the original-problem panel,
  the completed-session trace) — cards in cards.
- Form labels reused the uppercase eyebrow style at 11px (off the eyebrow
  spec and hard to read as labels); `EYEBROW` itself was 11px uppercase at
  `muted-foreground/70`.
- Controls were `h-10`; inputs/textarea were fixed 13px on mobile (iOS zoom);
  body copy mixed 12/14/17px; step prompt jumped 17→18px at `sm`.
- `STAGE_ORDER` import was unused (pre-existing ESLint error).

### CranialNerveChallengeTool
- Approved clinical status language (rose = inhibited, amber = hypertonic,
  `cleared` token for corrected findings) and true 10px uppercase eyebrows
  were kept.
- Remaining issues: 10px status chips (`StatusChip`, `cleared`), 12px labels
  and report values, `muted-foreground/70` eyebrow hints, 14px error heading,
  inputs/textareas without the 16/13px mobile/desktop rule, mixed `size="sm"`
  buttons, and the weekly review week selector used a solid primary active
  button alongside the solid primary Save button.

### ProceduresPage
- Loading state used `min-h-screen` inside the Practice hub pane.
- Segmented controls (top tabs, category/sort filters, protocol reference
  tabs) were `rounded-lg` tracks with `h-7` items instead of the DESIGN
  segmented spec (`rounded-xl` track, `h-8` items).
- Priority items were white `bg-card` tiles inside the tinted priority card
  (cards in cards); overview stat labels were 12px with `/80` muted icon;
  search input was fixed 13px on mobile; `Brain Zones` was title case in
  filter/tab labels (data values unchanged).

## Batches applied

### Batch A — Worksheets list + Voice onboarding ✅
- [x] WorksheetsPage: header `mb-6`; group labels sentence case at 12px
      semibold muted (matches Library group headings); `Personal growth`
      sentence case; card icons 16px; focus-visible ring on cards; `break-words`
      on titles/descriptions; scroll-wrapper fix preserved.
- [x] VoiceOnboardingForm: labels 11px sentence case; inputs/textarea
      `h-9 rounded-lg text-[16px] md:text-[13px]`; lesson type is a DESIGN
      segmented control (`rounded-xl bg-muted/60 p-1`, `h-8` items, active
      `bg-card shadow-xs`, `aria-pressed`); submit is the single solid primary
      `h-9 rounded-lg text-[13px]`; success state tokenised (primary tint tile,
      serif 22px heading, sentence-case copy, outline/ghost actions); all
      fields, ids, validation, handlers and state preserved.

### Batch B — History matrix mobile + tables ✅
- [x] Removed the duplicate outer `overflow-x-auto` wrappers; each table now
      uses only the `Table` primitive's own horizontal scroll container.
- [x] Matrix `min-w-[420px]` (was 640px); sticky Finding column
      `min-w-[148px] sm:min-w-[220px]`; finding names wrap on phones and stay
      nowrap at `sm:`; category/row/footer text moved onto the 11/13px scale;
      session year and legend glyphs raised to 11px; `/50` placeholders
      normalised to `text-muted-foreground`; priority star 11px.
- [x] Column headers overridden to sentence case, normal tracking and full
      muted-foreground contrast; `North Star` → `North star`, `Next Session
      Note` → `Next session note`.
- [x] No nested vertical scroll; matrix horizontal scroll remains inherent to
      the matrix table at 390px (only the sticky Finding column is pinned).

### Batch C — LimitingBeliefsTool step-card polish ✅
- [x] `CARD` → `rounded-xl p-4 sm:p-5`; sidebar/mobile panels and `<details>`
      → `rounded-xl`.
- [x] De-nested bordered boxes: detective sequence, identity answer panel,
      permission note panel, completed-session trace and original-problem
      panel are borderless `bg-muted/30`; the four check questions are plain
      hairline-divided rows (`divide-y divide-border/50`).
- [x] `EYEBROW` → 10px uppercase tracking 0.14em at full muted-foreground;
      form labels use a new sentence-case `FIELD_LABEL` (13px medium
      foreground); body copy unified to 13px, emphasis to 15px, prompts to
      18px; controls unified to `h-9`; inputs/textarea use 16px mobile / 13px
      desktop (loop answer 15px desktop); removed unused `STAGE_ORDER` import.
- [x] All state, autosave, resume, doorway/loop logic and copy unchanged.

### Batch D — Cranial challenge + Procedures ✅
- [x] CranialNerveChallengeTool: status chips and cleared chip 11px; 12px
      labels/values → 13px; error heading 15px; eyebrow hints normalised to
      full muted-foreground and tracking 0.14em; inputs/textarea use 16/13px;
      action buttons unified to `h-9 rounded-lg text-[13px]`; delete icon
      button `h-9 w-9`; weekly review week selector is now an outline control
      with primary tint when active (one solid primary per view); confidence
      buttons `h-9 w-9`. Rose inhibited / amber hypertonic / `cleared` status
      mapping and all data logic untouched.
- [x] ProceduresPage: loading state `py-16` (no `min-h-screen`); segmented
      controls aligned to `rounded-xl` track + `h-8` items; priority items
      de-boxed to plain rows with hover tint; overview stat labels 11px and
      muted icon normalised; search input 16/13px; `Brain zones` sentence case
      in filter/tab labels (stored category value unchanged); badges use the
      shared Badge defaults; header/commit buttons 13px.

## Verification

- [x] `pnpm typecheck` — passes with 0 errors.
- [x] ESLint on all six edited files — 0 errors (only pre-existing
      `no-explicit-any` warnings in CranialNerveChallengeTool,
      VoiceOnboardingForm and ProceduresPage).
- [ ] Browser visual check not performed in this subagent (no authenticated
      browser session); changes are class/markup only, verified by typecheck +
      lint.

## Left undone / intentional

- **History matrix horizontal scroll on mobile** is inherent to the matrix
  table; at 390px the sticky Finding column is visible and the session columns
  scroll horizontally within the table's single scroll container. Tightening
  min widths and allowing finding names to wrap reduces how much scrolling is
  needed, but a full mobile card layout would change the matrix interaction
  and was out of scope.
- **CranialNerveChallengeTool 10px uppercase labels** (`Left`, `Right`,
  `Light stims`, `Isolate CN III`, `Left eye`, `Right eye`, `Saved daily
  report`) are genuine eyebrows and were kept at 10px uppercase with 0.14em
  tracking; all other 10px content was raised to 11px+.
- **LimitingBeliefsTool serif step headings** stay at 22px, matching the
  established sheet/page heading size used by `SelfWorkPage` and the
  worksheets; they were already consistent across all seven stages.
- **`cleared` token** in CranialNerveChallengeTool was left as-is (approved
  DESIGN exception for cleared/corrected findings); rose/amber clinical status
  meaning unchanged.
- No new tokens were needed.
