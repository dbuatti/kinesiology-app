-- CN I–III 21-Day Self-Practice Challenge — daily logs + weekly reviews.
--
-- Each daily log is one row per practitioner per date (upsert on user_id,
-- log_date). Every field from the digital tracker is stored explicitly:
-- stems, reflex points, every CN II light direction per eye, CN III isolate
-- directions per eye, context, symptoms and notes.
--
-- Weekly reviews follow the same pattern: one row per week (1–3).
--
-- Idempotent: safe to re-run.

create table if not exists public.cranial_nerve_daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  log_date date not null,
  baseline_im boolean not null default false,

  -- CN I — Olfactory
  cn1_stem text,
  cn1_point text,
  cn1_smell_l text,
  cn1_smell_r text,

  -- CN II — Optic
  cn2_stem text,
  cn2_point_l text,
  cn2_point_r text,
  cn2_light_l_straight text,
  cn2_light_l_above text,
  cn2_light_l_below text,
  cn2_light_l_lateral text,
  cn2_light_l_medial text,
  cn2_light_r_straight text,
  cn2_light_r_above text,
  cn2_light_r_below text,
  cn2_light_r_lateral text,
  cn2_light_r_medial text,

  -- CN III — Oculomotor
  cn3_stem text,
  cn3_lid_l text,
  cn3_lid_r text,
  cn3_l_medial text,
  cn3_l_up text,
  cn3_l_down text,
  cn3_l_lid text,
  cn3_l_up_right text,
  cn3_l_down_right text,
  cn3_r_medial text,
  cn3_r_up text,
  cn3_r_down text,
  cn3_r_lid text,
  cn3_r_up_left text,
  cn3_r_down_left text,

  -- Context / notes
  sleep_hours numeric(4,1),
  screen_hours numeric(4,1),
  stress integer,
  symptoms text[] not null default '{}'::text[],
  notes text not null default '',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint cranial_nerve_daily_logs_user_date_key unique (user_id, log_date),
  constraint cranial_nerve_daily_logs_stress_check check (stress is null or stress between 0 and 5)
);

create table if not exists public.cranial_nerve_challenge_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_number integer not null check (week_number between 1 and 3),
  most_frequent_flag text not null default '',
  cn3_direction_pattern text not null default '',
  context_link text not null default '',
  confidence integer check (confidence is null or confidence between 1 and 5),
  what_noticed text not null default '',
  correction_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint cranial_nerve_challenge_reviews_user_week_key unique (user_id, week_number)
);

alter table public.cranial_nerve_daily_logs enable row level security;
alter table public.cranial_nerve_challenge_reviews enable row level security;

drop policy if exists "Practitioner manages cranial challenge logs" on public.cranial_nerve_daily_logs;
create policy "Practitioner manages cranial challenge logs"
  on public.cranial_nerve_daily_logs
  for all to authenticated
  using (public.is_practitioner() and user_id = auth.uid())
  with check (public.is_practitioner() and user_id = auth.uid());

drop policy if exists "Practitioner manages cranial challenge reviews" on public.cranial_nerve_challenge_reviews;
create policy "Practitioner manages cranial challenge reviews"
  on public.cranial_nerve_challenge_reviews
  for all to authenticated
  using (public.is_practitioner() and user_id = auth.uid())
  with check (public.is_practitioner() and user_id = auth.uid());

revoke all on public.cranial_nerve_daily_logs from anon;
revoke all on public.cranial_nerve_challenge_reviews from anon;
grant select, insert, update, delete on public.cranial_nerve_daily_logs to authenticated;
grant select, insert, update, delete on public.cranial_nerve_challenge_reviews to authenticated;

create index if not exists idx_cranial_nerve_daily_logs_user_date
  on public.cranial_nerve_daily_logs (user_id, log_date desc);
create index if not exists idx_cranial_nerve_challenge_reviews_user_week
  on public.cranial_nerve_challenge_reviews (user_id, week_number);
