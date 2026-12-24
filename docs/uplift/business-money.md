# Design uplift — Money, Audit, Marketing

Section routes: `/money` (`?tool=income`, `?tool=planning`), `/audit`,
`/marketing` (plus `/business/*` redirects, unchanged).

## Pages audited

- `src/pages/MoneyPage.tsx` — Overview, Income, Planning tabs
- `src/components/money/WeeklyIncomeTool.tsx` (Income tab)
- `src/components/money/PlanningTool.tsx` (Planning tab, incl. Add-work dialog)
- `src/pages/BusinessPage.tsx` — /audit and /marketing host
- `src/pages/ClientAuditPage.tsx` — `ClientAuditTool` (Rates, Timetable,
  Rate simulator, AI Roadmap tabs + modals + bulk bar)
- `src/pages/MarketingEnginePage.tsx` — `MarketingEngineTool` (OS guide,
  Prompt studio, Template studio)
- Section-only components confirmed by import graph (imported solely by
  `ClientAuditPage.tsx`, not by Settings or any other page):
  `src/components/crm/settings/ClientRow.tsx`,
  `src/components/crm/settings/TimetableVisualizer.tsx`,
  `src/components/crm/settings/RoadmapTasks.tsx`

Not edited (different section): `src/components/money/ClientHeatmapTool.tsx`
(used by Follow-up) and all shared layout/ui/shared components.

## Findings

### Readability

- Client audit body copy and metadata repeated `text-[10px]` labels
  (historical prices, "current rate set", "contacted", nudge status, mobile
  card labels, salary slider labels/ticks, pending changes, timetable legend).
- ClientRow status pills were ALL CAPS + tracking ("REVIEW", "NO REPLY",
  "MANUAL", "LOW DATA") and used text glyphs `✓` / `✗` for nudge status.
- Title-case control copy: "Active & Upcoming", "1-3 Months", "Preferred
  Time", "Target Earnings", "Weekly Increase", "Set Target", "Save Override",
  "Refresh AI Analysis", "Generate Tasks", "Apply Schedule", etc.
- Money/Planning/Income metric tiles used an improvised 28px figure
  (`text-[28px] tracking-[-0.03em]`) outside the DESIGN.md scale; audit
  summary tiles used `text-2xl font-bold` with a gradient wash.
- Client audit and timetable used `text-muted-foreground/60` for meaningful
  secondary copy, below comfortable contrast.

### Density & de-nesting

- `/audit` was a stack of cards: summary tiles with gradient + grid overlay,
  weekly simulator card, sticky filter card, and three collapsible cards.
  The simulator was a card inside a card, with a 100px `ScrollArea` for the
  selected client chips.
- Salary simulator: how-to card, two tile cards, preset card, projection card
  containing a bordered table and bordered control card, client-preview card
  with a 450px `ScrollArea` and a bordered card per client, AI banner card
  with an absolutely-positioned gradient, roadmap/strategy cards with padded
  inner cards, revenue simulator card with two nested bordered panels.
- `ClientAuditPage` summary strip had an unpositioned `absolute inset-0`
  gradient overlay inside static cards and `bg-grid-white/[0.02]` decoration.
- Marketing was the most legacy screen: every section was a rounded `Card`
  with `p-8`, `shadow-md`, large `text-xl`/`text-2xl` headings, a 16px
  textarea, solid primary icon tiles, a gradient hero, and cards-in-cards.
  Template studio's single card sat in a 2-column grid leaving half empty.
- Timetable used `ScrollArea` fixed-height lists for unscheduled clients and
  pending changes, a solid-primary fortnightly card next to two shadowed
  cards, raw `violet-200` borders and `text-violet-700`, and a 3-column
  summary that stayed 3-up on phones.
- RoadmapTasks used raw amber/orange/indigo phase palettes.

### Layout & chrome

- **`/audit` and `/marketing` had no horizontal page padding** when hosted by
  `BusinessPage`; both tools relied on `AppLayout` for padding and only added
  `pt-6 pb-20` themselves. `BusinessPage` commented that tools brought their
  own `p-6`, but they did not.
- Marketing's internal tabs were the shadcn filled-pill `TabsList`; audit used
  custom underline buttons — two tab styles in the same hub.
- Audit filter toolbar was a sticky blurred Card with a gradient hairline;
  controls mixed `rounded-xl`/`rounded-lg`, `bg-muted/30`/`bg-background`,
  130–150px fixed selects and 18px search icon.
- Audit table headers used `p-4` (very airy), while rows mixed compact and
  spacious padding.
- Timetable header actions mixed rounded-xl/h-9 styles and label case; empty
  state copy was title case.
- ClientRow used inline hand-written `CheckSquare`/`Square` SVGs instead of
  lucide icons, plus broken `bg-muted0` classes left from an earlier green
  sweep (3 occurrences).
- ClientRow's rate and re-engagement dialogs were oversized (`p-10`, 56px
  solid-colour icon tiles, solid destructive badge and button, two solid
  primary buttons in the rate dialog).
- Marketing mobile tab labels wrapped to two lines; instructions column
  overflowed.

### Other

- ClientRow dialogs used `bg-destructive` (alert red) for the re-engagement
  outreach email, which is not a destructive or inhibited state.
- ClientRow status chips lacked sentence-case copy and the "Due" dot used
  the broken `bg-muted0`.
- Timetable cell chips used invalid `bg-primary/8`.
- `RoadmapTasks` repeated "No tasks yet…" in all four phases plus a second
  empty-state block.

## Batches applied

### Batch A — Readability, status language, standard controls ✅

- [x] Raised all sub-11px meta copy to 11px across ClientRow, ClientAudit,
      Timetable, RoadmapTasks, Marketing; body/list rows normalised to 13px.
- [x] Sentence-cased labels, headings, buttons, badges and table headers in
      Money/Income/Planning, Audit (all tabs + dialogs + bulk bar),
      Marketing, ClientRow and Timetable.
- [x] Replaced `✓` / `✗` text glyphs in nudge status with plain words;
      replaced inline SVG checkboxes with lucide `Square` / `SquareCheck`.
- [x] Fixed broken `bg-muted0` tokens (3 in ClientRow) and invalid
      `bg-primary/8` (Timetable) to token classes.
- [x] Removed raw `violet-*` / amber / orange / indigo palette classes from
      Timetable and RoadmapTasks in favour of indigo/muted tokens; phase
      meta now uses neutral tokens.
- [x] Added `tabular-nums` to metric figures, money columns, slider readouts
      and timetable prices.
- [x] Standardised metric tiles (Money, Income, Planning, Audit summary,
      salary progress, Timetable earnings) on `text-2xl font-semibold
      tabular-nums` and token colours (`warning-strong` for due/alert).
- [x] Plain-language dialogs: normalised audit modal titles/descriptions,
      labels to 11px muted, helper text to 11px; ClientRow dialogs converted
      from alert-red to indigo tint with one primary action each.

### Batch B — De-nesting, density, single scroll ✅

- [x] `BusinessPage` supplies the standard page padding
      (`px-4 py-6 sm:px-6 lg:px-8 lg:py-8`) and the tools' own
      `pt-6 pb-20` padding was removed; standalone wrappers still use
      `AppLayout`, so both hosts match.
- [x] Audit summary strip rebuilt as one bordered four-tile strip (gradients,
      grid overlay and hover-lift removed).
- [x] Weekly simulator de-carded into a plain section: quick-select row
      unboxed, selected chips no longer in a `ScrollArea`, projections in a
      borderless `bg-muted/50` panel with sentence-case labels.
- [x] Audit filter bar converted from a sticky blurred card to a flat sticky
      toolbar with hairline border and matching page gutters.
- [x] Collapsible client sections condensed (`p-4`, smaller header type,
      tighter table padding) with `aria-expanded` and labelled chevrons;
      lapsed-section highlight moved from clinical rose to amber warning
      tokens.
- [x] Salary simulator fully flattened: tinted how-to panel, single 2-tile
      progress strip, unboxed presets, plain projections table, borderless
      client preview with dividers (450px `ScrollArea` removed), tinted
      preview controls and results panel with plain rows.
- [x] AI Roadmap flattened: hero gradient removed (also fixed an
      unpositioned `absolute` overlay), roadmap and strategies as unboxed
      sections with hairline dividers, revenue simulator de-carded with a
      borderless results panel; 10px labels/ticks raised to 11px.
- [x] Marketing Engine rewritten as flat sections: Thought Catcher, Wins
      Vault and Testimonials as hairline-divided lists; Prompt studio as a
      two-column form + prompt panel; Template studio single full-width
      section with tinted how-to panel; removed all card-in-card nesting,
      gradients, `p-8`, oversized display headings and oversized inputs.
- [x] Timetable: earnings summary rebuilt as one 3-tile strip (solid-primary
      card removed, mobile stacks to one column), removed both fixed-height
      `ScrollArea` panes for plain lists, de-carded auto-resolve block,
      insights panel rebuilt without ghost background art, pending/unscheduled
      items as plain tinted rows.
- [x] RoadmapTasks condensed header/rows and removed the duplicated empty
      state (phase hint now only appears alongside existing tasks).

### Batch C — Layout, chrome & controls ✅

- [x] Marketing internal tabs converted from filled-pill `TabsList` to the
      same underline pattern as Rates & audit; icons hidden below `sm` so the
      three labels fit a 390px phone without wrapping or horizontal scroll.
- [x] Audit filters/search/sort controls aligned on `h-9 rounded-lg
      border-border bg-card`; sort/compact icon buttons `h-9 w-9`; quick
      select and section actions `h-8 rounded-lg`; status/sort copy
      sentence-cased.
- [x] Income ledger filter buttons converted from solid indigo fills to
      `rounded-full` pill toggles (tint active, muted idle) per DESIGN.md.
- [x] Planning view switch aligned to the DESIGN.md segmented pattern
      (`rounded-xl bg-muted/60 p-1`, `h-8` items, `bg-card shadow-xs` active).
- [x] Add-work dialog selects restyled to match `Input` (`h-9 rounded-lg`,
      16px mobile / sm desktop, token focus ring).
- [x] Audit bulk action bar restyled (tinted count tile, `h-8` controls,
      sentence-case labels, slide-in 300ms); dialogs titled sentence case.
- [x] ClientRow table cells condensed to `px-3 py-2.5`, rate selects aligned
      to `h-8`, action buttons to `h-8 rounded-lg`, icon buttons given
      consistent ghost hover; dialog paddings reduced.
- [x] Money/Income/Planning charts given a little right breathing room;
      list rows switched from `truncate` to `break-words` in narrow layouts.
- [x] Loading/empty/error states kept intact; audit loading spinner, retry
      buttons and error copy unchanged in behaviour.

## Verification

- `pnpm typecheck` — passes (0 errors), run after each batch and once more
  at the end.
- Browser check on local dev server `:8095` (now stopped), authenticated as
  the practitioner:
  - `/money` Overview at 1440 and 390, light + dark; `/money?tool=income` at
    1440 and 390; `/money?tool=planning` at 1440.
  - `/audit` Rates at 1440 and 390 (sticky bar + mobile cards), Timetable,
    Rate simulator and AI Roadmap tabs at 1440.
  - `/marketing` OS guide at 1440 and 390, Prompt studio and Template
    studio at 1440.
  - No console errors on any checked route.
  - Note: a parallel section's HMR updates occasionally reset page tab state
    during spot checks; each tab was re-opened and confirmed individually.

## Left undone (intentional / lower priority)

- [ ] `/audit` collapsible sections still use the shadcn `Card`/`CardContent`
      wrapper around each table region (kept as distinct table containers);
      `Card` import remains only for those three sections.
- [ ] The tiny popover email-body preview in ClientRow keeps a
      `max-h-32 overflow-y-auto` preview box; it is inside a popover overlay,
      not a page list.
- [ ] Timetable's week grid keeps horizontal `overflow-x-auto` on narrow
      screens (a real six-column schedule table; cards would lose the drag
      grid).
- [ ] `PlanningTool`'s "Your numbers" explanatory copy still mentions the
      hardcoded runway figures ($3,370 / $3,700) — copy/content decision,
      left untouched.
- [ ] Client audit loading state remains the existing large spinner rather
      than the shared skeleton; behaviour unchanged.
- [ ] Audit week simulator/rate simulator labels came from static copy with
      "Target Earnings" etc. converted in the new layout; underlying data
      and handlers are unchanged.

## Shared requests

- `src/components/ui/select.tsx`: `MarketingEnginePage`'s content-source
  `<SelectContent>` still uses raw `<div>` group headings between
  `<SelectItem>` children (pre-existing markup). This works visually but is
  not valid Radix select structure/typeahead; would be good to expose/use
  `SelectGroup` / `SelectLabel` consistently so the section can switch to
  them without touching shared UI itself.
- No new colour/spacing tokens were needed for this section.
