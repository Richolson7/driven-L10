-- Direct and group chats are readable only by the sender and the recipients.
-- Existing Everyone notes stay on the team channel. Existing direct notes move
-- onto a thread whose members are only those two people.

create table if not exists public.crm_message_threads (
  id bigint generated always as identity primary key,
  kind text not null,
  title text,
  direct_lo integer,
  direct_hi integer,
  created_by text,
  created_at timestamptz not null default now(),
  constraint crm_message_threads_kind_check check (kind in ('everyone', 'direct', 'group'))
);

create unique index if not exists crm_message_threads_everyone_uidx
  on public.crm_message_threads (kind)
  where kind = 'everyone';

create unique index if not exists crm_message_threads_direct_uidx
  on public.crm_message_threads (direct_lo, direct_hi)
  where kind = 'direct';

create table if not exists public.crm_message_thread_members (
  thread_id bigint not null references public.crm_message_threads (id) on delete cascade,
  team_id integer not null references public.crm_team (id),
  primary key (thread_id, team_id)
);

create index if not exists crm_message_thread_members_team_idx
  on public.crm_message_thread_members (team_id);

alter table public.crm_team_messages
  add column if not exists thread_id bigint references public.crm_message_threads (id);

insert into public.crm_message_threads (kind, title, created_by)
select 'everyone', 'Everyone', 'system'
where not exists (
  select 1 from public.crm_message_threads where kind = 'everyone'
);

insert into public.crm_message_thread_members (thread_id, team_id)
select t.id, m.id
from public.crm_message_threads t
join public.crm_team m on m.active is true and m.email is not null and btrim(m.email) <> ''
where t.kind = 'everyone'
on conflict do nothing;

insert into public.crm_message_threads (kind, title, direct_lo, direct_hi, created_by)
select distinct
  'direct',
  null,
  least(sender.id, msg.to_team_id),
  greatest(sender.id, msg.to_team_id),
  lower(msg.from_user)
from public.crm_team_messages msg
join public.crm_team sender on lower(sender.email) = lower(msg.from_user)
where msg.to_team_id is not null
  and not exists (
    select 1
    from public.crm_message_threads t
    where t.kind = 'direct'
      and t.direct_lo = least(sender.id, msg.to_team_id)
      and t.direct_hi = greatest(sender.id, msg.to_team_id)
  );

insert into public.crm_message_thread_members (thread_id, team_id)
select t.id, t.direct_lo
from public.crm_message_threads t
where t.kind = 'direct'
on conflict do nothing;

insert into public.crm_message_thread_members (thread_id, team_id)
select t.id, t.direct_hi
from public.crm_message_threads t
where t.kind = 'direct'
on conflict do nothing;

update public.crm_team_messages msg
set thread_id = t.id
from public.crm_message_threads t
where msg.thread_id is null
  and msg.to_team_id is null
  and t.kind = 'everyone';

update public.crm_team_messages msg
set thread_id = t.id
from public.crm_team sender, public.crm_message_threads t
where msg.thread_id is null
  and msg.to_team_id is not null
  and lower(sender.email) = lower(msg.from_user)
  and t.kind = 'direct'
  and t.direct_lo = least(sender.id, msg.to_team_id)
  and t.direct_hi = greatest(sender.id, msg.to_team_id);

create or replace function private.crm_thread_member(p_thread_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.crm_message_thread_members m
    where m.thread_id = p_thread_id
      and m.team_id = private.current_crm_team_id()
  );
$$;

revoke all on function private.crm_thread_member(bigint) from public, anon;
grant execute on function private.crm_thread_member(bigint) to authenticated;

create or replace function private.crm_team_messages_assign_thread()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_id integer;
  thread public.crm_message_threads%rowtype;
begin
  sender_id := private.current_crm_team_id();
  if new.thread_id is null and new.to_team_id is null then
    select id into new.thread_id from public.crm_message_threads where kind = 'everyone' limit 1;
  elsif new.thread_id is null and new.to_team_id is not null and sender_id is not null then
    insert into public.crm_message_threads (kind, direct_lo, direct_hi, created_by)
    values ('direct', least(sender_id, new.to_team_id), greatest(sender_id, new.to_team_id), private.current_crm_email())
    on conflict (direct_lo, direct_hi) where kind = 'direct' do update
      set kind = excluded.kind
    returning * into thread;
    new.thread_id := thread.id;
    insert into public.crm_message_thread_members (thread_id, team_id)
    values (new.thread_id, sender_id), (new.thread_id, new.to_team_id)
    on conflict do nothing;
  end if;
  if new.thread_id is null or not private.crm_thread_member(new.thread_id) then
    raise exception 'not a member of this conversation' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists crm_team_messages_assign_thread on public.crm_team_messages;
create trigger crm_team_messages_assign_thread
  before insert on public.crm_team_messages
  for each row execute function private.crm_team_messages_assign_thread();

alter table public.crm_message_threads enable row level security;
alter table public.crm_message_thread_members enable row level security;

revoke all on table public.crm_message_threads from anon, public;
revoke all on table public.crm_message_thread_members from anon, public;
grant select on table public.crm_message_threads to authenticated;
grant select on table public.crm_message_thread_members to authenticated;

drop policy if exists crm_message_threads_select on public.crm_message_threads;
create policy crm_message_threads_select on public.crm_message_threads
  for select to authenticated
  using ((select private.is_crm_team()) and private.crm_thread_member(id));

drop policy if exists crm_message_thread_members_select on public.crm_message_thread_members;
create policy crm_message_thread_members_select on public.crm_message_thread_members
  for select to authenticated
  using ((select private.is_crm_team()) and private.crm_thread_member(thread_id));

drop policy if exists crm_team_messages_select on public.crm_team_messages;
create policy crm_team_messages_select on public.crm_team_messages
  for select to authenticated
  using (
    (select private.is_crm_team())
    and thread_id is not null
    and private.crm_thread_member(thread_id)
  );

drop policy if exists crm_team_messages_insert on public.crm_team_messages;
create policy crm_team_messages_insert on public.crm_team_messages
  for insert to authenticated
  with check (
    (select private.is_crm_team())
    and (select private.current_crm_email()) <> ''
    and lower(from_user) = (select private.current_crm_email())
  );

drop policy if exists crm_team_messages_update_read on public.crm_team_messages;
create policy crm_team_messages_update_read on public.crm_team_messages
  for update to authenticated
  using (
    (select private.is_crm_team())
    and private.crm_thread_member(thread_id)
    and lower(from_user) is distinct from (select private.current_crm_email())
  )
  with check (
    (select private.is_crm_team())
    and private.crm_thread_member(thread_id)
  );

create or replace function public.crm_open_direct_thread(p_other integer)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me integer := private.current_crm_team_id();
  thread_id bigint;
begin
  if me is null or p_other is null or not private.is_crm_team() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.crm_team t where t.id = p_other and t.active is true) then
    raise exception 'recipient is not on the team' using errcode = '42501';
  end if;
  insert into public.crm_message_threads (kind, direct_lo, direct_hi, created_by)
  values ('direct', least(me, p_other), greatest(me, p_other), private.current_crm_email())
  on conflict (direct_lo, direct_hi) where kind = 'direct' do update
    set kind = excluded.kind
  returning id into thread_id;
  insert into public.crm_message_thread_members (thread_id, team_id)
  values (thread_id, me), (thread_id, p_other)
  on conflict do nothing;
  return thread_id;
end;
$$;

create or replace function public.crm_create_group_thread(p_title text, p_member_ids integer[])
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  me integer := private.current_crm_team_id();
  thread_id bigint;
  member_id integer;
begin
  if me is null or not private.is_crm_team() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_member_ids is null or coalesce(array_length(p_member_ids, 1), 0) < 1 then
    raise exception 'pick at least one teammate' using errcode = '22023';
  end if;
  insert into public.crm_message_threads (kind, title, created_by)
  values ('group', nullif(btrim(coalesce(p_title, '')), ''), private.current_crm_email())
  returning id into thread_id;
  insert into public.crm_message_thread_members (thread_id, team_id) values (thread_id, me);
  foreach member_id in array p_member_ids loop
    if exists (select 1 from public.crm_team t where t.id = member_id and t.active is true) then
      insert into public.crm_message_thread_members (thread_id, team_id)
      values (thread_id, member_id)
      on conflict do nothing;
    end if;
  end loop;
  return thread_id;
end;
$$;

revoke all on function public.crm_open_direct_thread(integer) from public, anon;
revoke all on function public.crm_create_group_thread(text, integer[]) from public, anon;
grant execute on function public.crm_open_direct_thread(integer) to authenticated;
grant execute on function public.crm_create_group_thread(text, integer[]) to authenticated;

create index if not exists crm_team_messages_thread_idx
  on public.crm_team_messages (thread_id, id desc);
