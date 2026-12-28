-- One sync run at a time per appointment.
-- 2026-12-28
--
-- syncSingleAppointment can be fired concurrently by the appointment trigger,
-- the 15-minute sync-missing-appointments sweep and a manual sync. Without a
-- lock, each run saw a null notion_page_id/notion_planner_id and created its own
-- Notion page (actionable #540).
--
-- The edge function now claims these columns atomically before touching Notion
-- and clears them in a finally block. A stale lock is reclaimed after 2 minutes.

alter table public.appointments
  add column if not exists notion_sync_lock_token text,
  add column if not exists notion_sync_locked_at timestamptz;

comment on column public.appointments.notion_sync_lock_token is
  'Short-lived token held by the sync-to-notion edge function while it writes this appointment to Notion.';
comment on column public.appointments.notion_sync_locked_at is
  'When the current notion sync lock was claimed; locks older than 2 minutes are considered stale.';
