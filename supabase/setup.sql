-- Run once in the SQL Editor of a dedicated Supabase project.
begin;
create table if not exists public.studyloom_progress (
 user_id uuid primary key references auth.users(id) on delete cascade,
 revision integer not null check (revision > 0),
 mutation uuid not null,
 payload jsonb not null check (jsonb_typeof(payload)='object' and payload->>'format'='studyloom-1')
);
alter table public.studyloom_progress enable row level security;
revoke all on public.studyloom_progress from public, anon, authenticated;
grant select, insert on public.studyloom_progress to authenticated;
grant update (payload,revision,mutation) on public.studyloom_progress to authenticated;
drop policy if exists own_library on public.studyloom_progress;
create policy own_library on public.studyloom_progress for all to authenticated
 using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
commit;
