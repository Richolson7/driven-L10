-- Today and tomorrow items for the Morning Huddle calendar.
-- Schedule only. No money columns.

create table if not exists public.huddle_calendar (
  id bigint generated always as identity primary key,
  day date not null,
  kind text not null,
  person text,
  company_id bigint references public.crm_companies (id),
  title text not null,
  time text,
  note text,
  created_by text,
  created_at timestamptz not null default now(),
  constraint huddle_calendar_kind_check check (kind in ('here', 'out', 'visit', 'incoming', 'delivery', 'pickup')),
  constraint huddle_calendar_title_check check (char_length(btrim(title)) > 0)
);

create index if not exists huddle_calendar_day_idx
  on public.huddle_calendar (day, kind);

alter table public.huddle_calendar enable row level security;

revoke all on table public.huddle_calendar from anon, public;
grant select, insert, update, delete on table public.huddle_calendar to authenticated;
grant usage, select on sequence public.huddle_calendar_id_seq to authenticated;

drop policy if exists huddle_calendar_staff on public.huddle_calendar;
create policy huddle_calendar_staff on public.huddle_calendar
  for all to authenticated
  using ((select private.is_crm_team()))
  with check ((select private.is_crm_team()));
