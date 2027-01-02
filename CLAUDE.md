# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # start dev server on http://localhost:8080
pnpm build        # production build (vite build only — does NOT typecheck)
pnpm typecheck    # tsc --noEmit over src; keep this at zero errors
pnpm lint         # eslint check
pnpm test         # vitest (pure logic only: scheduling, findings, summaries); runs in Melbourne time
pnpm preview      # preview production build
```

Because `vite build` strips types without checking them, run `pnpm typecheck` and `pnpm test` before pushing — type errors here have hidden real runtime bugs (undefined variables, dropped props).

### Edge function deploys

The Supabase CLI is installed via Homebrew at `/opt/homebrew/bin/supabase` (v2.115.0), already authenticated (`supabase login` was done — token lives outside the repo), and this project is linked (`Kinesiology App`, ref `xebtjnvfkroiplyzftas`). Restricted shells may not have `/opt/homebrew/bin` on PATH — call it by full path or `export PATH=/opt/homebrew/bin:$PATH` first. Do not reinstall Node/pnpm/supabase; they already exist.

```bash
export PATH=/opt/homebrew/bin:$PATH   # run first if /opt/homebrew/bin isn't on PATH
/opt/homebrew/bin/supabase functions deploy <function-name>   # deploy one edge function
/opt/homebrew/bin/supabase functions list                    # verify (status + version)
```

Deploying is the standing expectation (no need to ask the user) and the CLI is fully authenticated and project-linked — deploy, then confirm with `supabase functions list`. Subsequent deploys bump the version; new versions must be verified live.

GitHub Actions also deploys functions on push to main. Never put `SUPABASE_ACCESS_TOKEN` in a committed file.

## Architecture

**Resonance Kinesiology CRM** — a single-page React 19 + TypeScript + Vite app. It is a clinical practice management tool for a kinesiology practitioner: scheduling, client records, session documentation, and a library of clinical assessment tools.

### Provider stack (`src/App.tsx`)

```
QueryClientProvider → ThemeProvider → TooltipProvider → AuthProvider → ModeProvider → BrowserRouter
```

All routes are defined in `src/App.tsx` — do not split them into separate router files.

### Auth (`src/components/AuthProvider.tsx`)

Supabase auth. `session === undefined` = loading, `session === null` = logged out, `session = Session` = authenticated. `isPractitioner === undefined` = still resolving, `true` = the practice owner, `false` = a client-portal account.

**A session is not authorisation.** The practitioner and the client portal share one Supabase Auth pool, so a client's OTP session is a perfectly valid `authenticated` user. Every CRM route is wrapped in `practitionerOnly(<Page/>)` (`src/App.tsx`), which renders only when `isPractitioner === true` and otherwise sends the caller to `/portal` (client) or `/login` (signed out) — never add a bare `session ? …` route guard. `isPractitioner` comes from `public.is_practitioner()`, which reads `practice_practitioners` (migration `0213_practitioner_identity_and_rls_hardening.sql`); that table plus RLS is the real boundary, the route guard is only what keeps the UI honest. The same rule applies at the edge: `requirePractitioner()` in `supabase/functions/_shared/auth.ts` rejects a client's valid token.

Client-zone pages (`/portal`, `/portal/login`) mount `<NoIndex/>`; the admin shell does too (`MainLayout`), and `vercel.json` sends `X-Robots-Tag: noindex` on every admin path.

### Server-to-server calls (`supabase/functions/_shared/auth.ts`)

Database triggers and `pg_cron` call edge functions without a user. They send `x-rk-internal-token`, whose value lives in Vault (`internal_fn_token`) and is mirrored into the `RK_INTERNAL_TOKEN` function secret. `requireUser` / `requirePractitioner` / `requireServiceRole` accept that token, plus an exact match against `SUPABASE_SERVICE_ROLE_KEY`.

Why not just use the service key? The project's `SUPABASE_SERVICE_ROLE_KEY` is the new-style `sb_secret_…` key, so any code or SQL snippet holding the *legacy JWT* service-role key silently compares unequal and 401s — which is exactly how the Notion sync died quietly. When adding an internal caller: read `internal_fn_token` from `vault.decrypted_secrets`, send the header, and set `timeout_milliseconds := 30000` on `net.http_post` (the 5s default is shorter than a Notion sync).

### Zones (`src/lib/zones.ts`, `src/components/ModeProvider.tsx`)

The app has three **zones** — kinds of work, not practices (kinesiology, voice and piano are one practice to the practitioner, so every zone shows all of them):

- **Practice** — Today (`/`), Calendar, Sessions, People (`/clients`). The old Lessons page is gone: `/voice` redirects to `/calendar?show=lessons`; students stay at `/voice/clients`.
- **Business** — a focus zone for admin and client relationships: Inbox (`/inbox`), Follow-up (`/follow-up`), People, Assistant, Money (`/money`), Client audit (`/audit`), Calendar, Timetable, Marketing (`/marketing`)
- **Growth** — Morning Program, Journal, Practice Hub, Identity Work, Library, Worksheets

`src/lib/zones.ts` is the single source of truth for sidebar groups, the phone tab bar, the switcher, aura tints, breadcrumbs and the URL→zone rule (`zoneForPath`). Shared pages (`/assistant`, `/clients`, `/calendar`, `/settings`, `/availability`) keep whichever zone you were in. Edit zones there, never in Sidebar/MobileTabBar/MainLayout/SearchBar. The zone is stored as `AppMode` under `rk_app_mode` (old `clinical`/`voice` values normalise to `practice`); read it with `useAppMode()`.

Create dialogs (quick session, book session, book lesson, new client) live in `QuickActions` (top bar "+ New"); open them from anywhere with `window.dispatchEvent(new CustomEvent("rk:create", { detail: "quick" | "session" | "lesson" | "client" }))`. "Open the app on" (Today / Inbox / Calendar) is a per-device setting in `src/lib/start-page.ts`, applied once per browser session.

### Layouts

- `MainLayout` — authenticated shell. Contains sidebar navigation, sticky header stack (UpcomingMarquee → SessionTimer), background blur orbs, QuickActions FAB. Listens for `antigravity_fullscreen_change` window events.
- `AuthLayout` — bare wrapper for login/onboarding.
- Several pages render without either layout (print pages, `/notes-doc`) — they protect themselves with inline session checks.

**Important**: `MainLayout` wraps the `Outlet` with `key={location.pathname + location.search}` — changing the URL search params remounts the page. Multi-pane pages therefore drive pane/tab selection from internal `useState` initialised from the URL (deep links work as entry points) rather than live `useSearchParams`.

### Consolidated hubs

Several top-level nav items are multi-pane or tabbed hubs that wrap previously separate pages:

- `/library` — `LibraryPage.tsx` (UnifiedEditor two-pane tree): every reference lives here — foundations (PEACE, FN theory, COGS…), worksheets, practice tools, corrections (manual + reference) and print & documents (Print Hub, Practice Notes). Old routes (`/peace-framework`, `/resources/cogs`, `/resources/print`, `/practice/corrections*`, worksheet routes) redirect to `/library?tab=<id>`.
- `/practice` — `PracticeHubPage.tsx` (UnifiedEditor two-pane: Self Practice, Procedures, Quiz, Quick Calibrate, Corrections). Old `/practice/*` routes redirect to `/practice?tool=<id>`.
- `/identity` — `IdentityWorkspacePage.tsx` (UnifiedEditor two-pane: Map, Shifting, Alignment, Belief Shifting, Fractals). Old `/lab`, `/identity-map`, etc. redirect to `/identity?tool=<id>`.
- Belief Shifting (live) — `components/crm/LimitingBeliefsTool.tsx` + `lib/belief-shifting.ts` + `components/crm/BeliefShiftingSheet.tsx`: the Psych Alchemy 3.3 protocol (settle → entry → identity check → permission → 6-step loop → checks → integration) plus the Kajabi demo nuances (opposite belief asked up front; identity-doorway oscillation alternate loop; future-return + original-problem checks; blank/calm integration allowed), with the script/coach prompts beside the inputs. Keep wording aligned with the paper worksheet `BeliefShiftingWorksheet.tsx`. In a session, the header **Belief** button on the appointment page and the **Belief shifting** button on the client profile open it as a full-screen in-session sheet (never leaves the session or changes zone). Standalone/shared route `/belief-shifting` (`BeliefShiftingPage.tsx`, optional `?client=` / `?appointment=`) stays in the current zone; saves to `limiting_belief_sessions` with a v2 `dissolve_log` and resumes in-progress. Printable paper version: `/resources/belief-shifting/worksheet`.
- `/money` — `MoneyPage.tsx`: Overview (earned vs last month, unpaid, still to come, average session, 12-month paid revenue chart by practice, recent payments, top people) and Income (`?tool=income`, `components/money/WeeklyIncomeTool.tsx` — booked value by week + session ledger) and Planning (`?tool=planning`, `components/money/PlanningTool.tsx`). The client heat map moved out of Money into Follow-up.
- `/follow-up` — `FollowUpPage.tsx`: a small hub — Follow-up (triage queue, `FollowUpTab`) and Who to rebook (`?tool=rebook`, `components/money/ClientHeatmapTool.tsx`).
- `/audit`, `/marketing` — `BusinessPage.tsx` with a `tools` prop narrowing its tabs. `ClientAuditTool` takes `tabs`/`title`/`subtitle`/`showSummary` props (rates, timetable, salary = per-client rate simulator, suggestions). `/business`, `/business?tool=<id>` and old `/business/*` routes redirect to these (`salary`/`planning` → `/money?tool=planning`).
- `/inbox`, `/follow-up` — `AssistantPage` with `initialTab`, rendered as focused pages (just that tool, no Assistant header/metrics/tabs). `/assistant` is the full Assistant (chat, follow-up, inbox, launch). In an email thread, "Book the time they asked for" (`assistant-chat` `mode: "book_from_email"`) checks the person's upcoming Cal.com bookings (`_shared/upcoming-bookings.ts`); when the email moves one ("can't make the 26th, is the 3rd ok?") the pencil carries `reschedule_uid`/`reschedule_from` (`supabase_booking_proposals_reschedule.sql`) and `confirmBooking` reschedules that booking instead of creating a second one. Suggest reply sees the same bookings.
- `/clients` — `ClientsPage.tsx`, labelled **People** (internal Tabs: People, Clinical oversight). One list of kinesiology clients and voice/piano students, with a practice filter (`?practice=kinesiology|voice|piano`). `/oversight` redirects to `/clients?tool=oversight`.
- `/sessions` — `ClinicalHubPage.tsx`: real sessions first (new, up next, recent), then a "Practice & reference" section with the sandbox (`/practice/trial/*`, a practice client — nothing saved to a real record) and the corrections manual.

The unified editor primitive is `src/components/crm/UnifiedEditor.tsx` (`sections` with id/label/icon/group/render, `selectedId`/`onSelect`, left tree + right pane, mobile collapse).

**Pane extraction pattern**: full pages are exposed as both a named inner export and a default page wrapper, e.g. `export function ProceduresTool()` in `ProceduresPage.tsx` with `export default () => <AppLayout><ProceduresTool /></AppLayout>`. The hubs import the named inner export. Inner tools must NOT wrap themselves in `AppLayout` and must avoid URL-driven state that would remount the host page (see `SelfPracticeTool nested` prop for the internal-state pattern). Retired routes are kept as redirects so old links never break.

### Session page (`/appointments/:id`)

The most complex page. Uses `useAppointment` hook for Supabase fetch + history. Keyboard shortcuts (only active on this route): `Alt+F` fullscreen, `Alt+D` document view. Contains a tab system switching between clinical assessment components (CranialNerveAssessment, PrimitiveReflexAssessment, MuscleAssessment, BrainZoneAssessment, etc.).

Two session layouts sit side by side (`src/lib/session-preferences.ts`, localStorage `rk_session_page_version`, Settings → Appearance → Session page):

- **One-pager (default, v3)** — `src/pages/AppointmentV3Page.tsx`. The whole PEACE method is one scroll (`PreliminaryPhaseV3` → `EmbedPhaseV3`) with the client's name and a nested sub-menu on the left rail, plus a corrections dock on the right. Below `lg` the rail becomes a drawer and `PreliminaryPhaseV3`'s own tab bar reappears; on `lg`+ the rail drives its `subTab`. `onJumpToPhase` scrolls to the chapter instead of swapping views. Only the current phase's sub-menu is open in the rail. In Correct, `Corrections applied` is one row per finding (latest re-test, Not holding / Clear, attempts behind the chevron); from 1440px the wizard and note sit left and that log right, stacking again while the dock is open (`group-has-[[data-dock-open]]/session:` variants). Embed reports findings left to re-check via `onPendingRecheckChange`, and is only "Complete" at zero plus integration notes.
- **Classic (archived, v2)** — `src/pages/AppointmentV2Page.tsx`, always at `/appointments/:id/classic` (and `/appointments/demo/classic`). `/v2` and `/archive` redirect to `/classic`. `/appointments/:id/v3` forces the one-pager.

`/appointments/:id` and `/appointments/demo` use `SessionPageGate` in `App.tsx` to pick the layout from the preference. Demo routes are `/appointments/demo`, `/appointments/demo/v3` and `/appointments/demo/classic`.

Preliminary's sub-pages are one active panel at a time (driven by the one-pager's left rail on desktop, its own tab bar elsewhere): Intake & Vitals, Primitive Reflexes, Cranial Nerves, Intrinsic Stabilisation (the three checklists split out of the old Quick Assess tab), Muscles, Brain Zones, Eye Systems and Report. The original full **Primitive Reflex / Cranial Nerve assessment** tabs are hidden by default but not retired — the switch "Full reflex & nerve assessments" (Settings → Appearance, also the session rail's settings popover; localStorage `rk_show_legacy_prelim_tabs`) brings them back as "Reflex assessment (full)" and "Nerve assessment (full)" for the classic and one-pager layouts alike.

### Data layer

- **Supabase** (`src/integrations/supabase/client.ts`) — all live data. Tables: `clients`, `appointments`, and related assessment tables.
- **React Query** — wraps Supabase calls for caching in list/schedule views.
- **`src/data/store.ts`** — mock `Client[]` and `Appointment[]` used in demo/offline scenarios only.
- **`src/data/*.ts`** — large static domain data files (muscle anatomy, TCM channels, Luscher colours, quiz questions, mechano lessons). These are domain knowledge constants, not app state.

### Cranial nerve data (`src/data/cranial-nerve-data.ts`)

Canonical 12-nerve data for the reference page, assessment, printable, search and brain-reflex mapping. Synced Dec 2026 to `https://fnhrefapp.com/cranial-nerves` plus the FNH Foundations 2026 "Full Assessment" handout and lessons: each nerve carries `stemPoint`, `primaryEfferent`, `dysfunctionSigns` and `assessmentProtocol`. Key 2026 points: reflex point first, stimulus second; cranial nerves only inhibit (never hypertonicity); CN III = eye toward the bridge of the nose (convergence/medial), CN IV = down toward the tip of the nose, CN VI = lateral only (the old `HIDDEN_STIMS[3]` hide was removed); midbrain stem stim is GV26 philtrum + auditory nerve activation (not clavicle/ear cupping); CN VIII sits at the ponto-medullary junction. Rehab Calc follows the graded-reps protocol: find the level, dose 70% (just below), double weekly, every 30–60 min, match position, one drill.

Digital 21-day CN I–III challenge lives at Practice → CN I–III 21-Day Challenge (`src/components/crm/CranialNerveChallengeTool.tsx`, `src/lib/cranial-challenge.ts`), linked from Cranial Nerves Library. It saves every field to `cranial_nerve_daily_logs` and weekly reflections to `cranial_nerve_challenge_reviews` (migration `0222_create_cranial_nerve_challenge.sql`, practitioner-only RLS): every CN II light direction per eye, CN III isolate directions per eye, date, baseline IM, context, symptoms and notes. History is a detailed daily report with Copy results / Copy all days. Corrections sits next to Weekly review and uses only the currently selected daily log date — priority + saved afferent/efferent corrections go to `cranial_nerve_challenge_state` (migration `0223_create_cranial_nerve_challenge_state.sql`). Marking a pathway/stim cleared after correction stores `cleared_fields` in that state row (inside the `corrections` JSONB) — it never overwrites the original inhibition in `cranial_nerve_daily_logs`, so inhibition patterns remain trackable; the report overlays a `cleared` badge.

### ClinicalRegistry (`src/logic/registry.ts`)

Singleton that maps any finding (muscle name, nerve name, reflex) to its brainstem nuclei, meridian channel, and peak time. The single source of clinical truth that cross-references `muscle-info-data`, `tcm-channel-data`, and `brainstem-logic`.

### Component directories

- `src/components/crm/` — all domain components (100+). Clinical tools, assessments, reference modals, timers.
- `src/components/ui/` — shadcn/ui primitives, restyled to carry the design system (buttons, inputs, cards, tabs, menus, dialogs). Editing them is encouraged when a look should change app-wide — keep their props/APIs stable.
- `src/components/shared/` — generic utility components (ErrorBoundary, Breadcrumbs, ScrollToTop, BackToTop). To ask "are you sure?", use `await confirmAction({ title, … })` (`src/lib/confirm.ts`, rendered by `ConfirmHost` in App.tsx) — never `window.confirm`.
- `src/components/layout/PublicShell.tsx` — the frame for client-facing pages (portal sign-in, payment received, intake look-up, student profile): logo, serif title, navy pill button. Pages outside `MainLayout` set their tab title with `usePageTitle`.
- `src/components/docs/` — Google Docs-style UI (DocsHeader, DocsToolbar, DocsRuler) used in the Practice Notes page.
- `src/components/worksheets/` — long-form printable worksheet components.

### People (Phase 5, `supabase_people_practices.sql`)

Every person is one row in `clients`, whatever they do: `practices text[]` holds `kinesiology` / `voice` / `piano` (existing clients default to kinesiology). Kinesiology-only lists — session pickers, client audit, clinical oversight, duplicate resolution, the Notion "sync all clients" — filter with `.contains("practices", ["kinesiology"])`. When someone books kinesiology under an email that already has a row, that row gains `kinesiology` (calcom-webhook, sync-calcom-bookings, voiceToFnh) instead of a second row being created. Voice/piano students are added by the `people-backfill` edge function (Settings → Data & Tools → "One list of people": preview, apply, undo; each change is logged in `people_backfill_log`). Backfilled rows carry `source = 'voice_backfill'` and `notion_voice_client_id` — never `notion_page_id`, which is the kinesiology Notion client page. The app is the main record for students; Notion Voice Clients only receives copies. New students get a row the first time a lesson is scheduled (`_shared/people.ts` `ensurePerson`, called from voice-schedule-lesson). People and Follow-up show one entry per person: kinesiology sessions and voice/piano lessons (matched by email) form one history and one status. The Assistant works on the person: its picker lists people (`loadPeopleOptions`), a focused conversation sends `client_id` and, when they do lessons, `voice_student_email` too, and `assistant-chat` resolves either to the `clients` row and tells the model which tools serve which practice. `voice:<email>` ids remain only as a fallback for students with no record and for old links (the hub redirects them to `/clients/<id>/hub`). Launch campaigns build one entry per person (both identifiers when they do both; segment from their most recent practice). The client portal links by `client_id` only when the person does kinesiology — lesson-only students link by email and see their lessons (client-portal-link-account also repairs accounts linked the wrong way); someone who does both still gets the kinesiology portal, since `client_portal_accounts` holds one identity. Two statuses per person: **stage** (`src/lib/clientStatus.ts`: lead / active / at risk / lapsed, computed, plus `closed` set by hand — "Close — don't follow up" in Follow-up, the Client audit Follow-up column, reopen from People; `src/lib/people.ts` `setPersonClosed`; closed people are left out of Follow-up, the Assistant's needing-attention tool and pipeline counts) and **conversation** (needs reply / waiting on them from the thread, Done / Booked marks in `inbox_contact_state` by email — `saveContactMark` in `src/lib/inbox-marks.ts`, used by the Inbox and every email thread). The old warm/cold/lost tag and `client_email_status` are retired (`supabase_people_closed_stage.sql` moved "lost" to closed).

### Types (`src/types/crm.ts`)

`Client`, `Appointment`, `AppointmentWithClient`, `MuscleTestResult`, `CranialNerveTest`, `PrimitiveReflexTest`. The `Appointment` type is very wide — most clinical assessment fields are stored as nullable columns on the appointments table rather than in separate rows.

## Design tokens

The visual system (Sept 2026 redesign): cool-neutral surfaces + one indigo accent, Inter (optical sizing) for UI and Newsreader for page titles, tinted layered shadows, 10px base radius, ease-out-expo motion. Shared building blocks: `shared/PageHeader`, `shared/SectionCard`, `shared/HubTabs`, `layout/TopBar`, `layout/BrandMark`, `.eyebrow`, `.kbd`, `.spotlight`, `hooks/use-count-up`. Prefer sentence case for labels and controls; no gradient CTA buttons.


CSS variables are defined in `src/globals.css` and wired in `tailwind.config.ts`.
The visual spec itself — exact tokens, type scale, spacing, component rules and
the pre-commit checklist — lives in **`DESIGN.md`** (repo root). Read it before
any UI work; never invent values outside its tokens.

**Dark mode for raw palette classes.** Older components use light Tailwind palette classes (`bg-rose-50`, `border-indigo-200`, `from-emerald-50`, `text-violet-800`) without `dark:` variants. `scripts/gen-dark-palette.mjs` (run automatically by `pnpm build`) generates `src/styles/dark-palette.css`, which remaps every such class used in `src/` to a translucent tint / light text in dark mode. An explicit `dark:` variant always wins over it. Add `keep-light` to a subtree that must stay light (e.g. white print-preview sheets). Prefer tokens (`bg-muted`, `bg-primary/10`) in new code.

| Purpose | Token |
|---|---|
| UI primary / buttons | `hsl(var(--primary))` via `bg-primary` |
| UI destructive | `hsl(var(--destructive))` via `bg-destructive` |
| Chart indigo accent | `hsl(var(--chart-primary))` — use in Recharts `stroke`/`stopColor` |
| Chart rose accent | `hsl(var(--chart-destructive))` — use in Recharts `stroke`/`stopColor` |
| Chart emerald accent | `hsl(var(--chart-emerald))` |
| Chart piano (amber) accent | `hsl(var(--chart-piano))` — validated for both modes; kinesiology = chart-primary, voice = chart-destructive |
| Website brand navy (logo, `#172B5F`) | `hsl(var(--brand))` via `text-brand`/`bg-brand` — public landing page; logo is `layout/BrandLogo` (`BrandLogo`, `BrandStar`), and `.landing` scopes the website's warm, lighter surface tokens |
| Google Docs-style page bg | `hsl(var(--docs-surface))` |
| Google Docs-style toolbar | `hsl(var(--docs-toolbar))` |

SVG/Recharts attributes support CSS variables: `stroke="hsl(var(--chart-primary))"` works in modern browsers.

Do not hardcode `#4f46e5`, `#e11d48`, `#10b981`, or `#F9FBFD` — use the tokens above. Static domain colour data in `luscher-data.ts` and `tcm-channel-data.ts` is intentionally hardcoded (it represents the actual colour values of the Luscher and TCM systems).

## Layout philosophy — flat, full-bleed, single-scroll

Default to how most modern web apps feel (Linear, Notion, Superhuman), not a dashboard of boxed-in widgets:

- **One scroll region per page.** A page should scroll via the outer `#main-scroll-container` (`MainLayout.tsx`), not grow its own nested `overflow-y-auto` pane for ordinary content. A fixed-height, internally-scrolling pane is only correct for something that behaves like a real chat UI (input anchored, history scrolls within it, e.g. `MessageList.tsx`/`AssistantPage.tsx`'s Chat tab) — a list, form, or table is not that, and should just flow in the page (see `FollowUpTab.tsx`, `LaunchCampaignTab.tsx`, `CommsInbox.tsx` for the corrected pattern).
- **Content uses the full width it's given, not a narrower box floating in more padding.** Watch for compounding padding — a page's own `p-4`/`p-6`, plus a card's own `p-3`/`p-4`, plus a grid splitting that further, adds up fast on a narrow viewport (a real bug: a mobile input ended up ~130px wide from three layers of padding plus a 2-column grid). Prefer stacking full-width over splitting into columns unless there's real room.
- **Borders and card chrome (`.panel`, `rounded-xl border`) are for separating genuinely distinct regions, not the default wrapper for every section.** A sidebar-vs-content split earns a border; a settings section sitting in normal page flow usually doesn't need its own boxed card — spacing (`space-y-6`) and a heading are often enough.
- This is a standing preference, not a one-off fix — apply it by default in new work, and flatten what you touch in old screens, without waiting to be asked each time.

## Today (`src/pages/app/DashboardPage.tsx`, `src/lib/today.ts`)

The day across kinesiology, voice and piano: stats (today, booked this week, earned this week, unpaid), timeline + list of today's sessions and lessons, **Needs you** (replies waiting, unpaid, pencilled bookings, follow-ups, low-BOLT clinical alerts), Coming up (7 days), and a compact Your practice row (Morning Program, grounding, scratchpad). Every figure reuses the logic of the page it links to — never add a Today-only calculation. Each source is its own React Query so one failure never blanks the page.

## Sessions & lessons, and money (`src/lib/calendarItems.ts`)

`buildCalendarItems` is the one merged list of kinesiology appointments and voice/piano lessons, used by the Calendar, Today and the Assistant's metrics (fetchers `fetchVoiceLessons` / `fetchKinesiologyAppts` / `fetchVoiceBookings`, or `loadCalendarItems(from, to)` outside React). Money rules live beside it and are the only definition to use:

- **Paid**: kinesiology = `payment_received` (NOT `is_paid`, which only means "chargeable" and is set at booking); voice = Notion Payment or a `voice_bookings` row marked paid. Raw appointment rows: `appointmentRowIsPaid`.
- **Unpaid** (`isUnpaid` / `unpaidItems`): already happened, not cancelled, not free, has a price, not paid; Today and the metrics look back `UNPAID_LOOKBACK_DAYS` (60).
- Kinesiology statuses are capitalised (`"Cancelled"`) — compare case-insensitively.
- **At-a-glance badge**: `<PaymentStatusBadge/>` (`src/components/crm/PaymentStatusBadge.tsx`) is the visual form of those rules — `paid` → indigo tinted "Paid" (the badge `default` variant: `bg-primary/10 text-primary-strong` — DESIGN.md says green is banned, paid/clear uses the indigo accent), free → "Free", otherwise amber "Due $X". Used in the session header, `ClientAppointmentCard` (client page) and All Appointments; never invent a second paid/unpaid test.

Calendar deep links (read once, then internal state): `/calendar?show=unpaid` (Past, Unpaid filter), `/calendar?show=lessons` (voice & piano only).

**Rate policy (from 27 Nov 2026):** the public FNH price is **$95**, advertised by the separate `resonance-kinesiology` site (`kinesiology.danielebuatti.com`) and the Cal.com `fnh-neuro-new-client-95` link. The duplicate landing page inside this app also says $95. Existing clients stay on **$70** (event type `4279898`) until **March 2027**; **Matilda Joyes is already on $95** as a new client. Do not send rate-increase emails without explicit approval.

### Notion Appointments DB (`supabase/functions/sync-to-notion/appointment-sync.ts`)

Every appointment change fires `sync_appointment_to_notion()` → the `sync-to-notion` function (`sync-missing-appointments` on a 15-minute cron catches anything the trigger missed; `notion-appointments` / `notion-schema` are read-only health checks).

- **Status** is a Notion *status* property (not select — the payload keys differ): `AP` booked, `CH` session done, `OPCH` done and paid, `Cancelled` never happened. It only ever moves forward (`AP → CH → OPCH`), so a hand-set value is never rolled back; a cancellation overwrites AP/OPEN but never CH/OPCH, because the session did happen.
- **Clinical fields** (`Notes`, Key Findings, BOLT, Homework, …) are written on create and only into *empty* Notion properties afterwards — Notion is where the session write-up happens, and re-sending the CRM copy used to wipe it.
- Failures land in `webhook_failures` (Settings), not just the function log.

## Planning (`src/lib/planning.ts`, Money → Planning)

Income has two shapes and the plan keeps them apart: **steady work** (kinesiology/FNH priced from the session or client record; voice & piano lessons priced by length — $50/30, $75/45, $95/60 — from `loadCalendarItems`, last 90 days; backing tracks at their own price from The Plan) and **bigger work** (gigs, institutions, musical theatre, corporate — rows in Notion "The Plan", averaged over 12 months). The `plan-income` edge function reads The Plan read-only; `planKind` skips projects the CRM already counts (Kinesiology, FNH, Coaching, Teaching) and non-income ones so nothing is doubled. The weekly floor is living costs plus income tax (`grossForNet`, 2026–27 resident rates). Settings live in `planning_settings` (`supabase_planning_settings.sql`), falling back to localStorage until applied. The Plan must be shared with the Notion integration behind `NOTION_API_KEY`, or the page says so.

Two views: **Booked** (default) counts only what is actually booked — sessions, lessons and work in The Plan — against the floor, with "Weeks to fill" for the next 8 weeks; **Forecast** (`?view=forecast`) shows the typical-week averages. "Add upcoming work" writes a row into The Plan (`plan-income` with `action: "create"`), so forward income is recorded once, in Notion.

## Booking confirmations (`supabase/functions/_shared/event-types.ts`)

Both Cal.com webhooks receive every booking; `classifyEventType` decides which one owns it (known ids, then the event title/slug, so a new event type needs no code change): **fnh** → `calcom-webhook` (appointments row + `send-manual-onboarding`), **voice** → `calcom-voice-webhook` (Notion lessons + `voice-send-onboarding`), **other** (15/30 Min Meeting, 2 hour meeting…) → `calcom-webhook` sends `send-booking-confirmation`. `resolveEventType` gives the session name, length and price (event_pricing first). For coaching, `voice-create-booking`'s `confirmation` (`webhook` | `app` | `none`, stamped on the booking metadata) says who emails the student: `confirmBooking` passes `webhook`, Simple Book sends its own (`app`/`none`); no flag on an app booking = the webhook skips. Reconcile replays (`suppressEmail`) record missed bookings without emailing. Bookings list → "Resend confirmation" calls `resend-booking-confirmation` (`{ calcomBookingUid }`), which reads the booking from Cal.com and routes it to the right sender. Cal.com writes bookings to Apple Calendar; Google shows them only through the imported "General" calendar subscription.

Simple Book's repeat flow sends **one batched `voice-send-onboarding` email** for all newly created occurrences (single-booking callers remain backward compatible). The existing Sunday `send-session-reminders` cron is the week-before layer: one digest per person, with Stripe payment/profile/manage links only for voice sessions that still need action; paid + onboarded voice sessions are skipped. `calcom-event-email-settings` can flip Cal.com's `disableEmailsToAttendees` flag for the three voice event types, but that flag suppresses **all** default attendee mail including cancellations, so it stays off until the app owns those notices too. Cal.com availability is the source of truth: `voice-create-booking` rejects `force` and Simple Book has no "Book Anyway" path. If a slot is missing, review Cal.com's schedule or date overrides instead of writing a local-only booking.

## Voice Calendar Fallback (`src/lib/calendarItems.ts`, used by `UnifiedCalendarPage.tsx`)

Notion voice lessons and Cal.com voice_bookings are merged in `buildCalendarItems` (`src/lib/calendarItems.ts`). The logic:

1. **Primary** — Notion lessons (`voiceLessons`) are fetched via Supabase edge function. Each becomes a `CalendarItem` with local time (converted via `formatVoiceTime`/`voiceDateISO`).
2. **Fallback** — `voice_bookings` rows that lack a Notion lesson appear as fallback items. Dedup uses two layers:
   - `notionLessonIds` — if the voice_booking's `notion_lesson_id_1` or `notion_lesson_id_2` matches a fetched Notion lesson ID, skip it.
   - `matchedEmail` — if the voice_booking's email+date matches a Notion lesson's matched booking email+date, skip it.
3. **Filters** — fallback skips practitioner self-bookings (`student_email === session.user.email`), entries without a real student name, and cancelled bookings.
4. **Pricing** — uses `priceFor()` with event type key (`"5925021"` = 45min, `"1945081"` = 60min), detected via `voiceTimeDuration()`.
5. **Time display** — fallback entries with UTC times (e.g. `"5:15 AM UTC – 6:00 AM UTC"`) are converted to local time using the same `formatVoiceTime`/`voiceDateISO` helpers as Notion lessons.

**IMPORTANT**: When adding new dedup, always add a layer ON TOP of existing ones — never replace. Different voice_bookings have different columns populated (some have `notion_lesson_id_*`, others only have matching emails). The combination of both covers all cases.

## Database migrations

SQL migration files live at the repo root (`supabase_*.sql`) and in `supabase/migrations/NNNN_*.sql` (the numbered series is the newer, ordered history). Apply them manually via the Supabase dashboard or CLI — there is no automated migration runner.

`supabase db push` is not used here, and `supabase db dump --linked` prints short-lived CLI credentials (see `pg.sh` in the session scratch dir) — so `psql -c "set role postgres" -f <file>` is the usual way to apply one.
