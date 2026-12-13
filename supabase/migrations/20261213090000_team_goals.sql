-- Driven team goals v1 (Gung Ho individual goals + Raving Fans line).
-- Additive only: new tables, functions and policies. Touches no existing table.
-- Who: the active people on public.crm_team. Rich (rich@drivensol.com) is the owner.
-- Private by design: no finance, pay, cuts or owner notes live in these tables.

create table if not exists public.team_goal_profiles (
  member_id int primary key references public.crm_team (id),
  need_from_rich text not null default '' check (length(need_from_rich) <= 600),
  need_updated_at timestamptz,
  need_handled_at timestamptz,
  cycle_start date,
  cycle_end date,
  last_checkin_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.team_goals (
  id bigint generated always as identity primary key,
  member_id int not null references public.crm_team (id),
  slot smallint not null check (slot between 1 and 3),
  kind text not null default 'work' check (kind in ('work', 'personal')),
  title text not null check (length(btrim(title)) between 1 and 160),
  why text not null default '' check (length(why) <= 600),
  measure text not null default '' check (length(measure) <= 300),
  target_date date,
  raving_line text not null default '' check (length(raving_line) <= 300),
  next_step text not null default '' check (length(next_step) <= 300),
  status text not null default 'not_started'
    check (status in ('not_started', 'on_track', 'at_risk', 'off_track', 'done')),
  last_checkin_at timestamptz,
  cycle_start date not null default current_date,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists team_goals_one_per_slot
  on public.team_goals (member_id, slot) where not archived;
create index if not exists team_goals_member_idx on public.team_goals (member_id);

create table if not exists public.team_goal_checkins (
  id bigint generated always as identity primary key,
  goal_id bigint not null references public.team_goals (id) on delete cascade,
  member_id int not null references public.crm_team (id),
  status text not null check (status in ('on_track', 'at_risk', 'off_track', 'done')),
  next_step text not null default '' check (length(next_step) <= 300),
  note text not null default '' check (length(note) <= 600),
  checked_in_at timestamptz not null default now()
);
create index if not exists team_goal_checkins_goal_idx on public.team_goal_checkins (goal_id, checked_in_at desc);

-- Who is calling. Both read only the caller's own JWT.
create or replace function private.goals_me()
returns int
language sql stable security definer set search_path = ''
as $$
  select t.id from public.crm_team t
  where t.active is true
    and lower(t.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  limit 1;
$$;

create or replace function private.goals_is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.goals_me() is not null
     and lower(coalesce(auth.jwt() ->> 'email', '')) = 'rich@drivensol.com';
$$;

revoke all on function private.goals_me() from public, anon;
revoke all on function private.goals_is_owner() from public, anon;
grant execute on function private.goals_me() to authenticated;
grant execute on function private.goals_is_owner() to authenticated;

alter table public.team_goal_profiles enable row level security;
alter table public.team_goals enable row level security;
alter table public.team_goal_checkins enable row level security;

revoke all on public.team_goal_profiles, public.team_goals, public.team_goal_checkins from anon;
grant select, insert, update on public.team_goal_profiles to authenticated;
grant select, insert, update on public.team_goals to authenticated;
grant select on public.team_goal_checkins to authenticated;

-- Each person reads and writes their own rows. Rich reads everyone's.
drop policy if exists goals_profiles_read on public.team_goal_profiles;
create policy goals_profiles_read on public.team_goal_profiles for select to authenticated
  using (member_id = (select private.goals_me()) or (select private.goals_is_owner()));
drop policy if exists goals_profiles_write on public.team_goal_profiles;
create policy goals_profiles_write on public.team_goal_profiles for insert to authenticated
  with check (member_id = (select private.goals_me()));
drop policy if exists goals_profiles_update on public.team_goal_profiles;
create policy goals_profiles_update on public.team_goal_profiles for update to authenticated
  using (member_id = (select private.goals_me()))
  with check (member_id = (select private.goals_me()));

drop policy if exists goals_goals_read on public.team_goals;
create policy goals_goals_read on public.team_goals for select to authenticated
  using (member_id = (select private.goals_me()) or (select private.goals_is_owner()));
drop policy if exists goals_goals_insert on public.team_goals;
create policy goals_goals_insert on public.team_goals for insert to authenticated
  with check (member_id = (select private.goals_me()));
drop policy if exists goals_goals_update on public.team_goals;
create policy goals_goals_update on public.team_goals for update to authenticated
  using (member_id = (select private.goals_me()))
  with check (member_id = (select private.goals_me()));

drop policy if exists goals_checkins_read on public.team_goal_checkins;
create policy goals_checkins_read on public.team_goal_checkins for select to authenticated
  using (member_id = (select private.goals_me()) or (select private.goals_is_owner()));

-- Weekly check-in. One call per goal. Only the goal's owner can check in.
create or replace function public.goals_check_in(
  p_goal_id bigint, p_status text, p_next_step text, p_note text default ''
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me int := private.goals_me();
  g public.team_goals%rowtype;
begin
  if me is null then raise exception 'not on the Driven team' using errcode = '42501'; end if;
  if p_status not in ('on_track', 'at_risk', 'off_track', 'done') then
    raise exception 'bad status';
  end if;
  select * into g from public.team_goals where id = p_goal_id and member_id = me and not archived;
  if not found then raise exception 'that goal is not yours' using errcode = '42501'; end if;
  insert into public.team_goal_checkins (goal_id, member_id, status, next_step, note)
    values (g.id, me, p_status, left(coalesce(p_next_step, ''), 300), left(coalesce(p_note, ''), 600));
  update public.team_goals
     set status = p_status, next_step = left(coalesce(p_next_step, ''), 300),
         last_checkin_at = now(), updated_at = now()
   where id = g.id;
  insert into public.team_goal_profiles (member_id, last_checkin_at) values (me, now())
    on conflict (member_id) do update set last_checkin_at = now(), updated_at = now();
end $$;

-- Rich marks a "what I need from Rich" item handled.
create or replace function public.goals_mark_need_handled(p_member_id int)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.goals_is_owner() then raise exception 'owner only' using errcode = '42501'; end if;
  update public.team_goal_profiles set need_handled_at = now(), updated_at = now()
   where member_id = p_member_id;
end $$;

-- Team view: work-goal titles and status only. No why, no needs, no personal goals.
create or replace function public.goals_team_view()
returns table (
  member_id int, member_name text, slot smallint, title text, status text,
  last_checkin_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.name, g.slot, g.title, g.status, p.last_checkin_at
  from public.crm_team t
  join public.team_goal_profiles p on p.member_id = t.id
  left join public.team_goals g
    on g.member_id = t.id and not g.archived and g.kind = 'work'
  where t.active is true and private.goals_me() is not null
  order by t.name, g.slot;
$$;

revoke all on function public.goals_check_in(bigint, text, text, text) from public, anon;
revoke all on function public.goals_mark_need_handled(int) from public, anon;
revoke all on function public.goals_team_view() from public, anon;
grant execute on function public.goals_check_in(bigint, text, text, text) to authenticated;
grant execute on function public.goals_mark_need_handled(int) to authenticated;
grant execute on function public.goals_team_view() to authenticated;

-- Seed: one empty profile per active team member with a sign-in email.
-- No goals are invented; each person writes their own.
insert into public.team_goal_profiles (member_id)
select t.id from public.crm_team t
where t.active is true and t.email is not null
on conflict (member_id) do nothing;
