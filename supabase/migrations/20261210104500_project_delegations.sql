-- Project handoffs Rich tracks under the L10 Task Tracker.
-- Columns are the project, who it was delegated to, the day it was
-- delegated, and the day it needs to be done. No money, margin, cash,
-- or other scorecard fields.
--
-- Access matches public.driven_tasks: the L10 hub uses the anon key
-- with no sign-in on the Task Tracker, and that table's policy is
-- "allow all" (using true, with check true) for the public role.
-- RLS stays on. This does not change driven_tasks, driven_rocks,
-- driven_sprints, or dashboard_data.

create table public.driven_project_delegations (
  id bigint generated always as identity primary key,
  project text not null,
  delegated_to text not null default '',
  delegated_on date,
  due date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint driven_project_delegations_project_not_blank check (length(btrim(project)) > 0)
);

comment on table public.driven_project_delegations is
  'Projects Rich still needs finished, who they were handed to, and when they are due. No financial fields.';

alter table public.driven_project_delegations enable row level security;

create policy "allow all"
  on public.driven_project_delegations
  for all
  using (true)
  with check (true);

grant select, insert, update, delete on table public.driven_project_delegations to anon, authenticated, service_role;
grant usage, select on sequence public.driven_project_delegations_id_seq to anon, authenticated, service_role;

alter publication supabase_realtime add table public.driven_project_delegations;
