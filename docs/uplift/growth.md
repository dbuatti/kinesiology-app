# Growth section — design uplift audit & fixes

Section routes: `/morning-program`, `/journal`, `/practice`, `/identity`, `/library`, `/worksheets` (plus owned `/belief-shifting`, `/self-work`).
Reference: `DESIGN.md`, `CLAUDE.md`, `AUDIT.md` (session-page batches A–C, not repeated here).

## Pages audited

- `src/pages/MorningProgramPage.tsx`
- `src/pages/JournalPage.tsx`
- `src/pages/PracticeHubPage.tsx`
- `src/pages/IdentityWorkspacePage.tsx`
- `src/pages/LibraryPage.tsx`
- `src/pages/WorksheetsPage.tsx`
- `src/pages/BeliefShiftingPage.tsx`
- `src/pages/SelfWorkPage.tsx`

Section-only components confirmed by import graph:

- Practice tools: `SelfPracticePage.tsx`, `ProceduresPage.tsx`, `QuizPage.tsx`, `QuickCalibratePage.tsx`, `src/components/quiz/*`
- Identity tools: `IdentityShiftingTool`, `IdentityAlignmentTool`, `IdentityShiftingBackground`, `IdentityAlignmentBackground`, `LimitingBeliefsBackground`, `LimitingBeliefsAnalysis`, `FractalTool`, `FractalNode`, `LimitingBeliefsTool`
- Morning tools: `HeartMathBreathing`, `PractitionerVitals` (exclusive to Morning Program)
- Self Work tools: `BreathRecoveryTool`, `LimitingBeliefsSelfWork` (exclusive to Self Work)

## Findings

### Readability

- Body and meta text at 9–10px across Morning Program step descriptions, Journal dates/extractions/labels, identity tools, quiz options, Self Work flow labels.
- All-caps used for real headings/buttons/status words: Morning Program “Reset Daily” / “Active Ritual Tool” / Qigong block; Identity tab triggers and phase headings; Journal “ANALYZING…”, “Added”, “Save & Analyze”; Self Work buttons/status; quiz “Consulting AI Oracle…”, result labels.
- Hardcoded palette colours instead of tokens: indigo-*, purple-*, amber-*, rose-* in identity tools, quiz, Procedures, SelfPractice; full dark “glass” theme with hardcoded `#0A1411` / `#121C17` / mint-green rgba in Self Work (+ `BreathRecoveryTool`, `LimitingBeliefsSelfWork`); dark bg-card with white text in SelfPractice Protocol Mastery card.
- Raw palette classes banned: `bg-rose-*` / `emerald` in Self Work (mint green), quiz, identity tools.
- Emoji in UI: quiz toast “🔥”, limiting-beliefs complete heading “✅”.

### Density / de-nesting / controls

- Journal: `CardContent p-8` + nested `p-4` cards for extracted insights (cards-in-cards), 20px composer textarea with `shadow-inner`, 18px entry body, 20px meeting-question text, solid primary fills on category toggles and “Added” badges, delete buttons hidden until hover (unusable on touch), inconsistent button heights (h-14, h-10, h-9, h-7) and truncating extraction text.
- Morning Program: protocol rows `p-6 border-2` with 12×12 tiles and 10px descriptions; dark `bg-foreground` Qigong block with low-contrast muted text; oversized quote card (`p-10`, 4rem tile, `shadow`).
- Identity workspace: tab triggers as 10px uppercase tracking buttons; two promo cards with `shadow-xl` 12×12 solid tiles and `text-xl` headings; pane padding `p-6 md:p-8` and heavy `border-2` tinted blocks.
- Practice tools: `SelfPracticePage` 300px chart, `p-6` session cards, `rounded-3xl` cards, `text-2xl` stat/headings, uppercase “TODAY”, 10px badges; Procedures `h-12` buttons/search, card-in-card priority tiles, filters as primary/default toggles at `text-[11px]`; Quiz `h-14` buttons with `shadow-lg`/`translate-y` hover, 3 stat cards at `p-6 rounded-3xl`, question card `p-8 md:p-12 shadow-xl`.
- Identity tools: `rounded-2xl` cards, `shadow-2xl`/`shadow-xl` panels, 120px empty-state icon tiles, duplicate “Proposed Primary Primary” heading, solid `bg-primary` header with white text and low-contrast header button.
- Self Work: surfaces/tiles hardcoded white/5 etc. no-op once tokenised; `rounded-[26px]` dock; large 56px buttons.

### Layout & chrome

- Worksheets: list route rendered its own `h-full overflow-y-auto` pane inside MainLayout's `#main-scroll-container` (nested scroll region); cards `rounded-2xl` with 14px bold titles and 12px descriptions.
- Journal: page-wide tabs, composer card and entries all used different radii/heights; category row + session select didn't stack cleanly on narrow widths.
- Identity workspace: nested tab lists inside UnifiedEditor pane lacked mobile-friendly sizing.
- Belief shifting: fixed `w-[220px]` client select overflowed narrow action row.

### Other

- Morning Program used a custom inline SVG `XIcon` instead of a lucide icon.
- Self Work tampered with `<meta name="theme-color">` to a hardcoded dark hex; self-contained phone layout duplicated dark surfaces.
- Quiz setup/results used `max-w`/`min-h-screen` wrappers that produced excess height inside the hub pane.

## Batches applied

### Batch A — Readability, tokens & sentence case ✅

- [x] Font-size floor: raised 9/10px body/meta text to 11–13px across growth pages and section components (Journal, Morning Program, Practice tools, Quiz components, Identity tools, Self Work).
- [x] Eyebrows only at ≤10px uppercase (Workspaces tabs, phase headings, status badges and buttons converted to sentence case).
- [x] One indigo accent: replaced all emerald/mint/hardcoded green, indigo/rose/amber/purple decorative palettes with primary/muted/foreground/background tokens. Clinical rose status in Cranial Challenge retained per DESIGN §2 status language.
- [x] Self Work re-themed from hardcoded dark/mint to app tokens (works in light and dark); dock, cards, inputs, status and delete-armed states all token-based; no hex left except approved constants.
- [x] Removed emoji from UI copy (quiz toast, limiting-beliefs heading).
- [x] Lucide icons only (removed Morning Program's inline `XIcon`).
- [x] `tabular-nums` on counts, scores, timers and chart stats.

### Batch B — De-nesting & density ✅

- [x] Journal: composer collapsed to `p-5` flat card, textarea `text-[15px]`; extracted insights are plain `bg-muted/50` rows (no nested cards), wrap instead of truncate; entry body `text-[15px]`; meetup questions `text-[15px]`; one solid primary per tab; h-9/h-8/h-7 consistent buttons; delete actions visible (opacity-60) and reachable on touch; empty/error/loading states sentence case, compact and tokenised.
- [x] Morning Program: protocol rows `p-3.5` single-border with 9×9 tiles and 12px descriptions; intention text on serif display scale; Qigong block is a tinted muted panel; quote panel reduced to `p-5/6` with 10×10 tile; protocol step labels sentence case.
- [x] Identity workspace: segmented tab controls follow the DESIGN spec (rounded-xl container, h-8 items, sentence-case labels); map promo cards converted to flat muted panels with primary-tinted 9×9 tiles; pane paddings normalised; background/learn panels rebuilt as flat, tokenised editorial sections.
- [x] Practice: Self Practice chart card, protocol mastery panel, tips and session cards flattened to `rounded-xl` / `p-4`; header actions h-9; tabs segmented; session badges 11px; empty state uses outline secondary CTA (one solid primary per view).
- [x] Procedures: filter bar/search h-9, sort/category segmented controls tokenised and sentence case, priority card flat, priority items plain rows; reference tab header/badge normalised; tab triggers h-7.
- [x] Quiz: setup/result/playing views rebuilt on the type scale and tokens (h-9 buttons, flat cards, sentence-case labels, `rounded-lg` options, 12–13px copy, tinted alert states, no heavy shadows or translated hover).
- [x] Fractal tool & node: flat tokenised cards, readable 11–13px content, sentence-case labels, primary-tinted tiers/root badges, hover-visible actions.
- [x] Limiting beliefs: analysis views, transcript, and tool panels normalised to 11–13px, flat cards, token colour and sentence case.
- [x] Self Work: Breath Recovery and Limiting Beliefs self-work tools re-pointed to tokens with 13–16px text, 44px+ touch targets, sentence-case buttons and no glass/glow.

### Batch C — Layout & chrome ✅

- [x] Worksheets: removed nested `overflow-y-auto` pane; list now renders in `AppLayout` (outer scroll only), Grid cards `rounded-xl` / `p-4` with 13px title/description; selected worksheet view unchanged (own full-screen renderer).
- [x] Belief Shifting: client picker responsive (`w-full sm:w-[220px]`).
- [x] Practice Hub: empty state typography aligned to scale.
- [x] Library: `truncate` → wrapping labels; card grid hierarchy/spacing aligned; serif page title 26px; group names sentence case.
- [x] Journal header actions stack and normalise to h-9.
- [x] Self Work root removed hardcoded font family / meta theme override; dock height and labels readable.

### Verification

- [x] `pnpm typecheck` — passes with 0 errors (transient unrelated `ClientRow.tsx` syntax error from another section disappeared before final run).
- [x] Browser check (dev server on `:8096`, authenticated, desktop 1440×900 + narrow 390×844): all routes `/morning-program`, `/journal`, `/practice` (+ `?tool=quiz|cranial-challenge|procedures`), `/identity` (+ `?tool=shifting|alignment|limiting|fractals`), `/library` (+ `?tab=cranial`), `/worksheets`, `/belief-shifting`, `/self-work` render with no horizontal overflow, no sub-10px visible text, no console errors (only the expected Framer Motion reduced-motion warning from the OS setting).
- [x] Screenshots reviewed for `/journal`, `/morning-program` (desktop) and `/worksheets` (390px).

## Left undone

- `CranialNerveChallengeTool` / `Procedures` nested assessment surfaces keep their existing 10px uppercase field labels and rose status mapping (approved clinical status language); deeper table/chart pass not attempted.
- `LimitingBeliefsTool` (1770 lines) had its 9–10px text floored and is already token-based; its internal spacing/step-card polish beyond that was not redone.
- Worksheet renderers under `src/components/worksheets/**` (long-form print/layout components, some print-oriented) were not restyled in this pass.
- `PractitionerGrounding` still uses the old dark glass styling (see Shared requests).
- Morning Program's `EmptyState` dashed wrapper kept as the established ritual-focus empty pattern.

## Shared requests

- `src/components/crm/PractitionerGrounding.tsx` (also used by Today `TodaySections.tsx`): still hardcoded dark `bg-[hsl(238_26%_10%)] text-white`, indigo/rose accent classes, `shadow-2xl`, uppercase 10px labels, `text-2xl` headings. Needs the same tokenisation pass as `HeartMathBreathing` / `PractitionerVitals`; today it shows as a dark card inside the light-mode Morning Program canvas.
- `src/components/crm/BoltTimer.tsx`, `src/components/crm/CoherenceAssessment.tsx` (embedded in `PractitionerVitals`): were left as-is; verify their surfaces read correctly on the new plain `bg-card` container in both themes.
- No new tokens were needed.
