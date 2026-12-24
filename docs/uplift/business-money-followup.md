# Design uplift follow-up — Money, Audit, Marketing

Follow-up to `business-money.md` (and the shared request logged in
`shared-calendar.md`). Only the owned files below were touched; changes are
uncommitted for parent review.

## Files changed

- `src/pages/ClientAuditPage.tsx`
- `src/pages/MarketingEnginePage.tsx`
- `src/components/crm/settings/ClientRow.tsx`

Not changed: `src/components/money/PlanningTool.tsx` (see left undone).

## Changes

- [x] **`ClientAuditPage` loading state** — replaced the bespoke 48px
      border-spinner block with the shared `LoadingState` from
      `@/components/shared/PageState`, keeping the "Loading client rates…"
      label and the same `loading` branch. Removed unused `Card`/`CardContent`
      import.
- [x] **`ClientAuditPage` grouped sections** — the three collapsible client
      groups (Active & upcoming, 1–3 months, 3+ months) no longer use shadcn
      `Card`/`CardContent`. Each is now a flat `<section>` separated by a
      `border-t border-border` hairline, with an un-tinted header row and a
      hairline between header and content. All buttons, `aria-expanded`,
      labelled chevrons, select-all controls, counts/badges, empty states,
      tables, mobile cards and `ClientRow` handlers are unchanged.
- [x] **`MarketingEnginePage` content-source select** — wrapped the two groups
      in Radix `SelectGroup` with `SelectLabel` from
      `@/components/ui/select` (already exported) instead of raw `<div>`
      headings. Label styling overridden to sentence case (`normal-case
      tracking-normal`) at 11px muted to match DESIGN.md and the previous look.
      The other two selects stay flat `SelectContent` blocks as they were.
      No other text/heading issues found worth changing in this file.
- [x] **`ClientRow` availability popover preview** — removed the nested
      `max-h-32 overflow-y-auto` scroller on the email-body preview. It is now
      a plain tinted panel with the preview text clamped to 6 lines
      (`line-clamp-6`). The full body still opens in the Email/SMS action;
      no sending logic changed. Note: the preview no longer scrolls, so the
      booking link at the bottom is hidden behind the clamp in the preview
      only — send via Email/SMS still carries the full message.

## Left undone (intentional)

- [ ] **`PlanningTool` hardcoded runway copy** — line 450 still says "Your
      runway budget comes to about $3,370, which with tax is its $3,700
      target." This is stale hardcoded copy whose figures no longer match the
      computed `view.floor` values; replacing it needs a content/finance
      decision (and a decision on whether to reference the live floor values),
      so it was left untouched. No other typography/label issue stood out.
- [ ] Browser visual check not run in this pass; the parent should spot-check
      `/audit` (Rates loading + collapsed/expanded groups at 1440/390),
      `/marketing` Prompt studio content-source dropdown, and the ClientRow
      availability popover.

## Verification

- `pnpm typecheck` — passes, 0 errors.
- `npx eslint` on the four owned files — 0 errors; pre-existing `no-explicit-any`
  warnings only in `ClientRow.tsx` (7) and `MarketingEnginePage.tsx` (2).

## Shared requests / notes

- `SelectGroup`/`SelectLabel` already existed in `src/components/ui/select.tsx`;
  no shared UI change needed. The `SelectLabel` default styling is uppercase
  with `tracking-[0.04em]`, which conflicts with DESIGN.md's sentence-case rule;
  overridden locally in `MarketingEnginePage`. Consider revisiting the shared
  `SelectLabel` default (would affect `ClientPicker`) if used more widely.
