-- Self-practice correction state for the CN I–III 21-day challenge.
--
-- One row per practitioner per daily log date:
--   priority_pathway — the single pathway marked priority (cn1 / cn2 / cn3)
--   corrections      — JSONB array of saved ItemCorrection records, wrapped with
--                      their pathway key/name so the Cranial Nerves page can
--                      show and edit the afferent/efferent correction.
--
-- Rechecking a pathway/stim clears the matching field on
-- cranial_nerve_daily_logs (I → C), so the log reflects the current status.
--
-- Idempotent: safe to re-run.

create table if not exists public.cranial_nerve_challenge_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  priority_pathway text,
  corrections jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date),
  constraint cranial_nerve_challenge_state_priority_check
    check (priority_pathway is null or priority_pathway in ('cn1', 'cn2', 'cn3'))
);

alter table public.cranial_nerve_challenge_state enable row level security;

drop policy if exists "Practitioner manages cranial challenge state" on public.cranial_nerve_challenge_state;
create policy "Practitioner manages cranial challenge state"
  on public.cranial_nerve_challenge_state
  for all to authenticated
  using (public.is_practitioner() and user_id = auth.uid())
  with check (public.is_practitioner() and user_id = auth.uid());

revoke all on public.cranial_nerve_challenge_state from anon;
grant select, insert, update, delete on public.cranial_nerve_challenge_state to authenticated;
