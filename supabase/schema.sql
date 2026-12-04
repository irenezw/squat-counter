-- Run once in the Supabase SQL editor (left sidebar: SQL Editor › New query).
-- One row per signed-in user per day; row-level security keeps every user's
-- rows invisible to everyone else, even through the public anon key.

create table public.squat_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null check (count > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.squat_days enable row level security;

create policy "Users read their own days"
  on public.squat_days for select
  using (auth.uid() = user_id);

create policy "Users insert their own days"
  on public.squat_days for insert
  with check (auth.uid() = user_id);

create policy "Users update their own days"
  on public.squat_days for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete their own days"
  on public.squat_days for delete
  using (auth.uid() = user_id);
