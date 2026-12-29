-- Team content calendar for the L10 Marketing tab.
-- Signed-in crm_team members can read and edit. No financial fields.

create table if not exists public.mkt_content_calendar (
  id bigint generated always as identity primary key,
  due_date date not null,
  content_type text not null check (content_type in ('Blog', 'Post', 'Reel', 'Email')),
  title text not null,
  channel text not null check (channel in ('LinkedIn', 'Facebook', 'Instagram', 'website', 'Email')),
  owner text not null check (owner in ('Amber', 'Annie', 'Rich', 'AI bot')),
  status text not null default 'Not started' check (status in ('Not started', 'Drafted', 'Approved', 'Posted')),
  link text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mkt_content_calendar_due_date_idx
  on public.mkt_content_calendar (due_date);

alter table public.mkt_content_calendar enable row level security;

revoke all on table public.mkt_content_calendar from public, anon;
grant select, insert, update, delete on table public.mkt_content_calendar to authenticated;
grant usage, select on sequence public.mkt_content_calendar_id_seq to authenticated;

drop policy if exists mkt_content_calendar_team on public.mkt_content_calendar;
create policy mkt_content_calendar_team
  on public.mkt_content_calendar
  for all
  to authenticated
  using ((select private.is_crm_team()))
  with check ((select private.is_crm_team()));

comment on table public.mkt_content_calendar is
  'Team marketing content calendar. Blog, post, Reel, and email due dates. No financial fields.';

insert into public.mkt_content_calendar (due_date, content_type, title, channel, owner, status, link, notes)
select v.due_date::date, v.content_type, v.title, v.channel, v.owner, v.status, nullif(v.link, ''), v.notes
from (values
  ('2027-01-01', 'Email', 'January Driven Brief', 'Email', 'Amber', 'Not started', '', '2027 marketing plan cadence. Monthly Driven Brief.'),
  ('2027-01-04', 'Post', 'Monday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-05', 'Blog', 'January blog: new-year reset', 'website', 'AI bot', 'Not started', '', '2027 marketing plan cadence. Monthly blog, first Tuesday.'),
  ('2027-01-06', 'Post', 'Wednesday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-07', 'Reel', 'Weekly Reel: New-year reset', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-01-08', 'Post', 'Friday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-11', 'Post', 'Monday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-13', 'Post', 'Wednesday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-14', 'Reel', 'Weekly Reel: New-year reset', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-01-15', 'Post', 'Friday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-18', 'Post', 'Monday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-20', 'Post', 'Wednesday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-21', 'Reel', 'Weekly Reel: New-year reset', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-01-22', 'Post', 'Friday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-25', 'Post', 'Monday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-27', 'Post', 'Wednesday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-01-28', 'Reel', 'Weekly Reel: New-year reset', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-01-29', 'Post', 'Friday company post: New-year reset', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-01', 'Post', 'Monday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-02', 'Blog', 'February blog: reliability and vendor consolidation', 'website', 'AI bot', 'Not started', '', '2027 marketing plan cadence. Monthly blog, first Tuesday.'),
  ('2027-02-03', 'Post', 'Wednesday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-04', 'Reel', 'Weekly Reel: Reliability and vendor consolidation', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-02-05', 'Email', 'February Driven Brief', 'Email', 'Amber', 'Not started', '', '2027 marketing plan cadence. Monthly Driven Brief.'),
  ('2027-02-05', 'Post', 'Friday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-08', 'Post', 'Monday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-10', 'Post', 'Wednesday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-11', 'Reel', 'Weekly Reel: Reliability and vendor consolidation', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-02-12', 'Post', 'Friday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-15', 'Post', 'Monday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-17', 'Post', 'Wednesday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-18', 'Reel', 'Weekly Reel: Reliability and vendor consolidation', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-02-19', 'Post', 'Friday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-22', 'Post', 'Monday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-24', 'Post', 'Wednesday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-02-25', 'Reel', 'Weekly Reel: Reliability and vendor consolidation', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-02-26', 'Post', 'Friday company post: Reliability and vendor consolidation', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-01', 'Post', 'Monday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-02', 'Blog', 'March blog: sustainability', 'website', 'AI bot', 'Not started', '', '2027 marketing plan cadence. Monthly blog, first Tuesday.'),
  ('2027-03-03', 'Post', 'Wednesday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-04', 'Reel', 'Weekly Reel: Sustainability', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-03-05', 'Email', 'March Driven Brief', 'Email', 'Amber', 'Not started', '', '2027 marketing plan cadence. Monthly Driven Brief.'),
  ('2027-03-05', 'Post', 'Friday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-08', 'Post', 'Monday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-10', 'Post', 'Wednesday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-11', 'Reel', 'Weekly Reel: Sustainability', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-03-12', 'Post', 'Friday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-15', 'Post', 'Monday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-17', 'Post', 'Wednesday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-18', 'Reel', 'Weekly Reel: Sustainability', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-03-19', 'Post', 'Friday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-22', 'Post', 'Monday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-24', 'Post', 'Wednesday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-25', 'Reel', 'Weekly Reel: Sustainability', 'Instagram', 'Amber', 'Not started', '', '2027 marketing plan cadence. Weekly phone video cut for Reels.'),
  ('2027-03-26', 'Post', 'Friday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-29', 'Post', 'Monday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.'),
  ('2027-03-31', 'Post', 'Wednesday company post: Sustainability', 'LinkedIn', 'Amber', 'Not started', '', '2027 marketing plan cadence. Also adapt for Facebook and Instagram.')
) as v(due_date, content_type, title, channel, owner, status, link, notes)
where not exists (select 1 from public.mkt_content_calendar);
