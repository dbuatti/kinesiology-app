# Design uplift — Inbox, Assistant, Follow-up

Section: `/inbox`, `/assistant`, `/follow-up`
Scope: `src/pages/AssistantPage.tsx`, `src/pages/FollowUpPage.tsx`,
`src/components/assistant/**` (17 components). `FollowUpPage` also mounts
`components/money/ClientHeatmapTool.tsx` (Who to rebook) which belongs to the
Money section and was not edited.

## Pages audited

- `/inbox` — `AssistantPage initialTab="inbox"` → `CommsInbox` asPage
  (filters, search, compose, expanded `ClientEmailThread`)
- `/assistant` — `AssistantPage` (metrics, needs-attention bar, Chat /
  Launch tabs, conversation list, chat + email views, client snapshot rail,
  pending bookings)
- `/follow-up` — `FollowUpPage` (`FollowUpTab` triage list + `ClientHeatmapTool`)
- Shared section components: `ClientPicker`, `ClientSnapshotPanel`,
  `PendingBookingsPanel`, `BookingProposalCard`, `DraftEmailCard`,
  `MessageList`, `MessageBubble`, `AssistantInput`, `EmailTemplatePicker`,
  `ConversationList`, `KeyMetricsBar`, `NeedsAttentionWidget`,
  `LaunchCampaignTab`.

## Findings

### Readability

- 10px body/meta text in email bubbles, send notice, retry control, tool
  evidence and Draft button (non-eyebrow below the 11px meta floor).
- `DraftEmailCard` headings used ALL CAPS + wide tracking at 14px ("DRAFT —
  NOT SENT YET", "EMAIL SENT SUCCESSFULLY"), outside the eyebrow rule.
- Tool-call chips rendered raw lowercase snake_case names (`get_available_slots`).
- Many inputs/selects/textareas lacked the 16px mobile size, so iOS Safari
  zooms on focus (campaign config + mobile rows, template name, email steer,
  thread/status selects, picker trigger).
- Metric numbers lacked `tabular-nums`; several 11–12px status lines in Inbox.
- Chat/campaign inputs improvised sizes (`14.5px`, 10px button).

### Density / hierarchy / de-nesting

- `KeyMetricsBar` was four separate bordered cards (dashboard stock row),
  each with its own border/radius; `text-amber-600` raw palette for outstanding.
- `NeedsAttentionWidget` duplicated card styling below it.
- `ClientSnapshotPanel` card avatar used raw gradients (`from-rose-400`,
  `from-indigo-400`, `text-white`); stats were a bordered box inside the rail.
- `DraftEmailCard` used shadcn `Card` (border + header/content), so inside the
  launch-campaign mobile cards it was a card-in-card, and the sent preview had
  its own nested scroll.
- `SlotEvidence` open state was a bordered box nested in the proposed-booking
  card.
- `LaunchCampaignTab` mobile rows were individual bordered cards inside the
  page (and each field stacked), desktop table columns overflowed at `md`
  widths (~800px min content in a ~720px area).
- `MessageList` empty state had a pulsing radial-gradient glow (coloured glow);
  streaming dots used `animate-bounce` (banned bounce motion); retry text 10px.
- `MessageList`/`MessageBubble`/`ClientEmailThread` user bubbles were solid
  `bg-primary`, adding multiple large solid fills per view alongside solid
  action buttons.
- `FollowUpTab` empty state was a bordered card around `EmptyState`.
- `BookingProposalCard` used stray `text-[10px]` mono.

### Layout & chrome

- **Assistant email view bug:** the non-inline `ClientEmailThread` wrapper was
  `min-h-0 flex-1 pt-3` (block, not flex), so the thread rendered its full
  content height (~3000px) and the composer sat below the clipped chat frame
  (measured textarea at y≈3119 in a 900px viewport). Clicking into the email
  view hid the composer entirely. Fixed by making the wrapper a flex column.
- `ClientPicker` trigger wrapped to two lines on mobile and desktop
  ("General (no client focus)"), stretching the header; now renders a compact
  controlled label (`General` / selected person name) with truncation and a
  context `className` so Inbox compose can go full width.
- `ClientEmailThread` header/status row wrapped awkwardly; status select text
  wrapped ("Waiting on / them"); now single line at w-180 and header wraps.
- `CommsInbox` active filter pill was solid `bg-primary` competing with the
  solid Compose button; now primary-tint pill per DESIGN pill toggle spec.
  Row "Book" action was also solid primary; now tinted outline.
- `CommsInbox` compose header (label + 220px picker + close) overflowed narrow
  phone widths; now wraps with full-width picker on mobile.
- `LaunchCampaignTab`: DayPicker active days used solid primary fill
  (7 solid buttons) — now primary-tint; table now `xl` only with mobile/tablet
  rows in one hairline list; desktop column widths reduced.
- `AssistantPage` view-mode toggle was raw `p-[3px]` + `bg-foreground/[0.05]`
  with 12.5px text; rebuilt to segmented-control spec (`rounded-xl bg-muted/60
  p-1`, `h-8 rounded-lg text-[12px] font-semibold`, active `bg-card shadow-xs`).
- `ClientSnapshotPanel` strip used a bordered card above the chat; now a
  borderless `bg-muted/50` summary panel; card stats use a hairline grid.
- `ConversationList` "New chat" was a second solid primary beside the chat send
  button; now outline.
- `KeyMetricsBar` mobile grid made Pipeline values cramped/wrapping (`At risk`);
  now single column below `sm`, 2-up at `sm`, 4-up at `lg`.
- `AssistantInput` focus glow used an arbitrary shadow; replaced with the
  token focus ring; send button `rounded-full` → `rounded-xl` button token.
- Missing `aria-label` on Inbox refresh / compose close / row icon actions.
- `FollowUpPage` / `HubTabs` and page padding already fine.

### Other

- No Supabase/schema/edge-function, route, or dependency changes.
- Shared components touched are also consumed by `ClientHubPage` (ConversationList,
  MessageList, PendingBookingsPanel, AssistantInput, ClientEmailThread,
  ClientSnapshotPanel) and `TimetablePage` (PendingBookingsPanel). Changes are
  visual-only and preserve props/logic; those pages should be re-checked by
  their owners.

## Batches applied

### Batch A — Readability ✅

- [x] Font-size floor: all non-eyebrow 10px text → 11px (email meta/notice,
      retry, tool evidence mono, launch draft button)
- [x] Removed uppercase/wide tracking from `DraftEmailCard` titles (sentence case)
- [x] Tool-call chip labels sentence-cased
- [x] Mobile-safe form controls: 16px on phones → 13px at `md` across
      LaunchCampaignTab, ClientEmailThread, EmailTemplatePicker, ClientPicker,
      CommsInbox search
- [x] `tabular-nums` on metric values and Inbox inline meta
- [x] Body copy aligned to `text-[13px]` on email bubbles and message bubbles

### Batch B — Density, de-nesting & tokens ✅

- [x] `KeyMetricsBar` rebuilt as one hairline-divided summary panel (2×2→4×1)
      with `text-warning-strong` replacing raw `text-amber-600`; 18px
      semibold tabular values
- [x] `ClientSnapshotPanel` avatars use token tints (no raw gradients/white);
      card stats hairline grid; strip borderless muted; Update rate outline tint
- [x] `DraftEmailCard` rewritten as flat tinted panel; removed nested scroll;
      card-in-card removed in LaunchCampaignTab
- [x] `SlotEvidence` detail de-boxed to left-rule list
- [x] `MessageList` removed radial glow, bounce animation → pulse; retry sizing
- [x] User/outbound bubbles tinted indigo instead of solid primary fills
- [x] `FollowUpTab` empty state de-boxed; list card to `rounded-xl`
- [x] `ConversationList` New chat → outline (single solid primary per view
      alongside send)
- [x] `LaunchCampaignTab` mobile entries in one hairline list, inputs laid out
      2-col at `sm`; labels 11px; headings semibold

### Batch C — Layout, chrome & interactions ✅

- [x] **Fixed clipped email composer** in Assistant email view (flex wrapper)
- [x] `ClientPicker` compact controlled label, truncation, optional className;
      Inbox compose picker full-width on mobile + wrapping header
- [x] `ClientEmailThread` header wraps, status select 180px single-line
- [x] Filter pills unified between Inbox and Follow-up (primary-tint active,
      bordered muted idle, 12px, `aria-pressed`)
- [x] Row action buttons raised to 12px, icon-only buttons get aria-labels
- [x] LaunchCampaignTab DayPicker tinted active, table only at `xl` with
      compact column widths; below `xl` stacked list
- [x] Assistant view toggle rebuilt to segmented-control spec
- [x] `AssistantInput` focus ring tokenised; send button radius token
- [x] Metrics grid responsive 1 / 2 / 4 columns

## Verification

- `pnpm typecheck` — clean (zero errors).
- `npx eslint src/pages/AssistantPage.tsx src/pages/FollowUpPage.tsx src/components/assistant/`
  — 0 errors, only existing `no-explicit-any` warnings.
- Browser (Chrome, authenticated via shared dev server; own dev server 8094
  started for smoke and stopped):
  - `/inbox` at 1440×900 and 390×844 — no horizontal overflow, expanded row
    thread + controls fit, zero console errors, 0 emerald/green pixels, 0
    text nodes below 10px.
  - `/assistant` at 1440×900 and 390×844 — metrics panel, picker, chat,
    Launch tab trigger, focused client chat (desktop) and focused client email
    view (desktop) — composer visible after fix, no horizontal overflow, zero
    console errors.
  - `/follow-up` at 1440×900 and 390×844 — pills, rows, mobile stacked actions,
    no horizontal overflow, zero console errors.
- Not interacted with (to avoid real side effects): sending email, confirming
  a booking, saving a campaign, marking a contact done.

## Left undone

- [ ] Launch tab full visual pass at 390/1440 — code reviewed and typechecked,
      but the shared dev server on :8080 stopped mid-check and :8094 has no
      auth session, so it was not screenshotted after the restructure.
- [ ] `/follow-up?tool=rebook` visual pass — `ClientHeatmapTool` is owned by the
      Money section.
- [ ] Pre-existing `any` warnings in the assistant components (not a design issue).
- [ ] `ClientEmailThread` inline expanded history still has a capped internal
      scroll (`max-h-[min(520px,60vh)]`) — intentional for a long email thread
      inside a list row; not a chat page though, flag if the parent prefers it
      to flow open.

## Shared requests

- None for tokens or shared chrome. No new tokens invented.
- Heads-up for Client Hub / Timetable owners: `ConversationList`,
  `MessageList`, `PendingBookingsPanel`, `AssistantInput`, `ClientEmailThread`
  and `ClientSnapshotPanel` received visual-only updates (outlined New chat,
  tinted user bubbles, flat snapshot strip, panel styling); APIs unchanged.
