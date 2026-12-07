-- Scorecard-only read. NOT applied until Rich approves this file.
--
-- dashboard_data (the Command Center row) stays locked to the Command Center
-- allowlist: Rich, Dan, and Josh. This function does not change that policy
-- and does not add anyone to that list.
--
-- It returns only the Sales and Ops week values the Level 10 scorecard graphs
-- draw, plus the four week dates. Cash, profit, margin, A/R, labor, and every
-- other key in week_data stay in the row. Meeting notes, issues, and history
-- are not returned. There is no write.
--
-- Callers: an active crm_team email that is one of Rich, Landon, Annie
-- (orders@drivensol.com), Patrick (logistics@drivensol.com), or Amber.
-- The check uses the JWT email, not user_metadata. House has no email and
-- is not included. Dan and Josh are not on this list; they already read the
-- full row through the Command Center allowlist.

create or replace function public.l10_scorecard_weeks()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller text := lower(coalesce(auth.jwt() ->> 'email', ''));
  readers text[] := array[
    'rich@drivensol.com',
    'landon@drivensol.com',
    'orders@drivensol.com',
    'logistics@drivensol.com',
    'amber@drivensol.com'
  ];
  metrics text[] := array[
    'revenue_weekly',
    'sales_by_week',
    'rigid_sales',
    'flexible_sales',
    'pallets_sales',
    'commission_freight',
    'pipeline',
    'quote_close_rate',
    'open_quotes',
    'new_opportunities',
    'wins',
    'losses',
    'quote_time',
    'fulfillment_time',
    'vendor_performance',
    'on_time_delivery'
  ];
  weeks text[] := array['w1', 'w2', 'w3', 'w4'];
  wd jsonb;
  result jsonb := '{}'::jsonb;
  metric text;
  week text;
  field text;
  raw jsonb;
  slots jsonb;
  day text;
begin
  if caller = '' or not (caller = any (readers)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.crm_team t
    where t.active is true
      and lower(t.email) = caller
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select d.week_data into wd
  from public.dashboard_data d
  where d.id = 'driven_cmd';

  if wd is null or jsonb_typeof(wd) is distinct from 'object' then
    return result;
  end if;

  foreach metric in array metrics loop
    foreach week in array weeks loop
      field := metric || '_' || week;
      raw := wd -> field;
      if raw is null or jsonb_typeof(raw) is distinct from 'number' then
        continue;
      end if;
      result := result || jsonb_build_object(field, (raw #>> '{}')::numeric);
    end loop;
  end loop;

  slots := wd -> 'slot_weeks';
  if slots is not null and jsonb_typeof(slots) = 'object' then
    result := result || jsonb_build_object('slot_weeks', '{}'::jsonb);
    foreach week in array weeks loop
      day := slots ->> week;
      if day ~ '^\d{4}-\d{2}-\d{2}$' then
        result := jsonb_set(result, array['slot_weeks', week], to_jsonb(day), true);
      end if;
    end loop;
  end if;

  return result;
end;
$$;

revoke all on function public.l10_scorecard_weeks() from public, anon;
grant execute on function public.l10_scorecard_weeks() to authenticated;

comment on function public.l10_scorecard_weeks() is
  'Sales and Ops week values for the Level 10 graphs. Does not open dashboard_data. No finance keys. No writes.';
