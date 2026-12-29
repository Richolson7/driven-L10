-- Morning huddle line walks. NOT applied to the live project.
-- Widen huddle_goals so line_walks can be stored, then add weekly goals of 2
-- for Rich and Landon. crm_activity.kind is free text, so logging a line walk
-- does not need a new column or a kind constraint change.
-- Do not apply this from the app. Run it in the Driven SQL editor.

alter table public.huddle_goals
  drop constraint if exists huddle_goals_metric_check;

alter table public.huddle_goals
  add constraint huddle_goals_metric_check check (metric = any (array[
    'touches'::text,
    'calls'::text,
    'emails'::text,
    'quotes_sent'::text,
    'sales_landed'::text,
    'wins'::text,
    'line_walks'::text
  ]));

insert into public.huddle_goals (company, scope, rep, metric, period, target)
select v.company, v.scope, v.rep, v.metric, v.period, v.target
from (
  values
    ('driven'::text, 'rep'::text, 'Rich'::text, 'line_walks'::text, 'week'::text, 2::numeric),
    ('driven', 'rep', 'Landon', 'line_walks', 'week', 2)
) as v(company, scope, rep, metric, period, target)
where not exists (
  select 1
  from public.huddle_goals g
  where g.company = v.company
    and g.scope = v.scope
    and coalesce(g.rep, '') = coalesce(v.rep, '')
    and g.metric = v.metric
    and g.period = v.period
);
