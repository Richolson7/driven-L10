-- Team scorecard feed. Approved by Rich to go live.
--
-- dashboard_data stays locked to the Command Center allowlist: Rich, Dan,
-- and Josh. This function does not change that policy and does not add
-- anyone to that list. Amber is not on that list.
--
-- It returns only weekly KPI numbers: sales activity, wins and losses,
-- sales dollars, pipeline, quote time, ops metrics, and A/R days, plus the
-- four week dates. Cash, net profit, gross margin, and labor percent are
-- not copied out. Neither are meeting notes, issues, or history.
-- There is no write.
--
-- Callers: Rich, Landon, Annie (orders@drivensol.com), Patrick
-- (logistics@drivensol.com), Amber, Dan, and Josh. The five CRM teammates
-- must also be active on crm_team. Dan and Josh are not on crm_team; they
-- are named here so the same feed works for them. The check uses the JWT
-- email, not user_metadata.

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
    'amber@drivensol.com',
    'drdanyoung79@gmail.com',
    'josh@drivensol.com'
  ];
  command_center text[] := array[
    'drdanyoung79@gmail.com',
    'josh@drivensol.com'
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
    'on_time_delivery',
    'ar_days'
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
  ) and not (caller = any (command_center)) then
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

  -- Close rate is stored as close_rate. The scorecard graph uses quote_close_rate.
  foreach week in array weeks loop
    field := 'quote_close_rate_' || week;
    if result ? field then
      continue;
    end if;
    raw := wd -> ('close_rate_' || week);
    if raw is not null and jsonb_typeof(raw) = 'number' then
      result := result || jsonb_build_object(field, (raw #>> '{}')::numeric);
    end if;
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
  'Weekly scorecard KPIs for the team graphs. No cash, net profit, gross margin, or labor. Does not open dashboard_data. No writes.';
