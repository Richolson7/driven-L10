-- Live scorecard numbers for Flexible sales, Rigid sales, Pipeline, Close rate,
-- and Commissions. The saved dashboard weeks never received these fields, so
-- the graphs stayed blank. This function reads QuickBooks invoice lines and
-- CRM deals. It returns weekly totals to the scorecard readers.
--
-- Individual commission rates and amounts are included only when the signed-in
-- email is Rich, Dan, or Josh. Everyone else gets the weekly commission total
-- and no per-person rate or amount.
--
-- Does not write. Does not open cash, net profit, gross margin, or labor.

create or replace function public.l10_scorecard_live()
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
  finance text[] := array[
    'rich@drivensol.com',
    'drdanyoung79@gmail.com',
    'josh@drivensol.com'
  ];
  weeks text[] := array['w1', 'w2', 'w3', 'w4'];
  wd jsonb;
  slots jsonb;
  result jsonb := '{}'::jsonb;
  week text;
  start_day date;
  end_day date;
  flex numeric;
  rigid numeric;
  pipe numeric;
  won_n integer;
  lost_n integer;
  close_rate numeric;
  comm numeric;
  period_won integer := 0;
  period_lost integer := 0;
  unclassified jsonb := '[]'::jsonb;
  detail jsonb := '[]'::jsonb;
  see_detail boolean := caller = any (finance);
begin
  if caller = '' or not (caller = any (readers)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.crm_team t
    where t.active is true and lower(t.email) = caller
  ) and not (caller = any (command_center)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select d.week_data into wd
  from public.dashboard_data d
  where d.id = 'driven_cmd';

  slots := case when wd is null then null else wd -> 'slot_weeks' end;
  if slots is null or jsonb_typeof(slots) is distinct from 'object' then
    slots := jsonb_build_object(
      'w4', to_char(date_trunc('week', (now() at time zone 'America/Chicago'))::date, 'YYYY-MM-DD'),
      'w3', to_char((date_trunc('week', (now() at time zone 'America/Chicago'))::date - 7), 'YYYY-MM-DD'),
      'w2', to_char((date_trunc('week', (now() at time zone 'America/Chicago'))::date - 14), 'YYYY-MM-DD'),
      'w1', to_char((date_trunc('week', (now() at time zone 'America/Chicago'))::date - 21), 'YYYY-MM-DD')
    );
  end if;

  result := result || jsonb_build_object('slot_weeks', slots);

  foreach week in array weeks loop
    if (slots ->> week) !~ '^\d{4}-\d{2}-\d{2}$' then
      continue;
    end if;
    start_day := (slots ->> week)::date;
    end_day := start_day + 6;

    select
      coalesce(sum(amount) filter (where grp = 'flexible'), 0),
      coalesce(sum(amount) filter (where grp = 'rigid'), 0)
    into flex, rigid
    from (
      select
        coalesce((line ->> 'amount')::numeric, 0) as amount,
        case
          when coalesce(line ->> 'item', '') ilike '*Flexibles:%'
            or coalesce(line ->> 'item', '') ilike 'Flexibles:%'
            or coalesce(prod.category, '') in ('Flexibles', 'Stretch Wrap / Film', 'Poly Bags / Tubing', 'Shrink Products', 'Lidding / Laminate Film')
            then 'flexible'
          when coalesce(line ->> 'item', '') ilike '*Rigid:%'
            or coalesce(line ->> 'item', '') ilike 'Rigid:%'
            or coalesce(line ->> 'item', '') ilike '*Ridgid:%'
            or coalesce(prod.category, '') in ('Ridgid', 'Rigid')
            then 'rigid'
          else 'other'
        end as grp
      from public.crm_qb_invoices inv
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(inv.lines) = 'array' then inv.lines else '[]'::jsonb end
      ) line
      left join public.crm_products prod
        on prod.qbo_item_id = nullif(line ->> 'item_id', '')
      where inv.txn_date >= start_day and inv.txn_date <= end_day
    ) sales;

    result := result || jsonb_build_object(
      'flexible_sales_' || week, flex,
      'rigid_sales_' || week, rigid
    );

    -- This week is the open pipeline now. Earlier weeks count deals that were
    -- still quoting at that week end: created by then, not yet won, and not
    -- yet lost or expired.
    if week = 'w4' then
      select coalesce(sum(d.line_value), 0) into pipe
      from public.crm_deals d
      where d.stage in ('working_on_quote', 'quote_sent')
        and coalesce(d.custom ->> '_status', 'open') <> 'lost';
    else
      select coalesce(sum(d.line_value), 0) into pipe
      from public.crm_deals d
      where d.created_at::date <= end_day
        and (
          nullif(d.custom ->> '_won_at', '') is null
          or (d.custom ->> '_won_at')::date > end_day
        )
        and not (
          (coalesce(d.custom ->> '_status', '') = 'lost' or d.stage = 'quote_rejected')
          and d.stage_changed_at::date <= end_day
        )
        and (
          d.stage in ('working_on_quote', 'quote_sent')
          or nullif(d.custom ->> '_won_at', '') is not null
          or coalesce(d.custom ->> '_status', '') = 'lost'
          or d.stage = 'quote_rejected'
        );
    end if;

    result := result || jsonb_build_object('pipeline_' || week, pipe);

    select count(*) into won_n
    from public.crm_deals d
    where coalesce(d.custom ->> '_status', 'open') <> 'lost'
      and nullif(d.custom ->> '_won_at', '') is not null
      and (d.custom ->> '_won_at')::date >= start_day
      and (d.custom ->> '_won_at')::date <= end_day;

    select count(*) into lost_n
    from public.crm_deals d
    where (
        coalesce(d.custom ->> '_status', '') = 'lost'
        or d.stage = 'quote_rejected'
      )
      and d.stage_changed_at::date >= start_day
      and d.stage_changed_at::date <= end_day;

    period_won := period_won + won_n;
    period_lost := period_lost + lost_n;
    if won_n + lost_n = 0 then
      close_rate := null;
    else
      close_rate := round((won_n::numeric / (won_n + lost_n)) * 1000) / 10;
    end if;
    if close_rate is not null then
      result := result || jsonb_build_object('quote_close_rate_' || week, close_rate);
    end if;
    result := result || jsonb_build_object(
      'wins_' || week, won_n,
      'losses_' || week, lost_n
    );

    select coalesce(sum(amount), 0) into comm
    from public.l10_commission_week_rows(start_day, end_day);
    result := result || jsonb_build_object('commissions_' || week, comm);
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
    'item', item,
    'amount', amount,
    'txn_date', txn_date
  ) order by txn_date, item), '[]'::jsonb)
  into unclassified
  from (
    select
      inv.txn_date,
      coalesce(line ->> 'item', '') as item,
      coalesce((line ->> 'amount')::numeric, 0) as amount
    from public.crm_qb_invoices inv
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(inv.lines) = 'array' then inv.lines else '[]'::jsonb end
    ) line
    left join public.crm_products prod
      on prod.qbo_item_id = nullif(line ->> 'item_id', '')
    where inv.txn_date >= (slots ->> 'w1')::date
      and inv.txn_date <= ((slots ->> 'w4')::date + 6)
      and coalesce(line ->> 'item', '') not ilike 'Pallets:%'
      and coalesce(line ->> 'item', '') not ilike 'Commission:%'
      and coalesce(line ->> 'item', '') not ilike 'Freight/%'
      and not (
        coalesce(line ->> 'item', '') ilike '*Flexibles:%'
        or coalesce(line ->> 'item', '') ilike 'Flexibles:%'
        or coalesce(prod.category, '') in ('Flexibles', 'Stretch Wrap / Film', 'Poly Bags / Tubing', 'Shrink Products', 'Lidding / Laminate Film')
        or coalesce(line ->> 'item', '') ilike '*Rigid:%'
        or coalesce(line ->> 'item', '') ilike 'Rigid:%'
        or coalesce(line ->> 'item', '') ilike '*Ridgid:%'
        or coalesce(prod.category, '') in ('Ridgid', 'Rigid')
      )
  ) leftover;

  result := result || jsonb_build_object(
    'scorecard_period', (slots ->> 'w1') || ' to ' || ((slots ->> 'w4')::date + 6)::text,
    'close_rate_period', case
      when period_won + period_lost = 0 then null
      else round((period_won::numeric / (period_won + period_lost)) * 1000) / 10
    end,
    'close_rate_won', period_won,
    'close_rate_lost', period_lost,
    'pipeline_now', (
      select coalesce(sum(d.line_value), 0)
      from public.crm_deals d
      where d.stage in ('working_on_quote', 'quote_sent')
        and coalesce(d.custom ->> '_status', 'open') <> 'lost'
    ),
    'unclassified_sales', unclassified,
    'commission_detail_allowed', see_detail
  );

  if see_detail then
    select coalesce(jsonb_agg(jsonb_build_object(
      'rep', rep,
      'rate', rate,
      'amount', amount
    ) order by rep), '[]'::jsonb)
    into detail
    from (
      select rep, rate, round(sum(amount), 2) as amount
      from public.l10_commission_week_rows((slots ->> 'w1')::date, ((slots ->> 'w4')::date + 6))
      group by rep, rate
    ) rows;
    result := result || jsonb_build_object('commission_detail', detail);
  end if;

  return result;
end;
$$;

-- Commission rows for a date range. Not granted to API roles. The scorecard
-- function is the only caller, and it strips rates and amounts unless the
-- reader is Rich, Dan, or Josh.
create or replace function public.l10_commission_week_rows(p_start date, p_end date)
returns table(rep text, rate numeric, amount numeric, close_date date)
language sql
stable
security definer
set search_path = ''
as $$
  with deal_invoice as (
    select d.id as deal_id,
      coalesce(
        nullif(d.qbo_doc_id, ''),
        (select p.qb_invoice_id from public.crm_order_payments p where p.deal_id = d.id and coalesce(p.qb_invoice_id, '') <> '' limit 1),
        (select i.qb_invoice_id from public.crm_qb_invoices i where i.deal_id = d.id limit 1)
      ) as qb_invoice_id
    from public.crm_deals d
  ),
  won as (
    select d.id as deal_id, d.company_id, d.sales_rep,
      coalesce(nullif(d.custom ->> '_won_at', ''), d.stage_changed_at::date::text)::date as close_date,
      di.qb_invoice_id
    from public.crm_deals d
    left join deal_invoice di on di.deal_id = d.id
    where d.stage = any (array['customer_po','driven_po','shipped','delivered','invoice_sent','paid'])
      and coalesce(d.custom ->> '_status', 'open') <> 'lost'
  ),
  invoice_only as (
    select null::bigint as deal_id, i.company_id, null::text as sales_rep, i.txn_date as close_date, i.qb_invoice_id
    from public.crm_qb_invoices i
    where not exists (select 1 from deal_invoice di where di.qb_invoice_id = i.qb_invoice_id)
  ),
  orders as (
    select * from won
    union all
    select * from invoice_only
  ),
  prepared as (
    select
      o.deal_id,
      coalesce(inv.txn_date, o.close_date) as commission_date,
      coalesce(im.gross_margin, d.gross_margin) as gross_margin,
      coalesce(
        private.commission_flat_rep(o.sales_rep, coalesce(inv.txn_date, o.close_date)),
        private.commission_flat_rep(c.owner, coalesce(inv.txn_date, o.close_date)),
        private.commission_flat_rep('Rich', coalesce(inv.txn_date, o.close_date))
      ) as closer_rep
    from orders o
    left join public.crm_deals d on d.id = o.deal_id
    left join public.crm_qb_invoices inv on inv.qb_invoice_id = o.qb_invoice_id
    left join lateral private.qb_invoice_money(o.qb_invoice_id) im on o.qb_invoice_id is not null
    left join public.crm_companies c on c.id = coalesce(o.company_id, inv.company_id)
  )
  select
    coalesce(p.closer_rep, 'Rich') as rep,
    flat.rate,
    case when flat.rate is null or p.gross_margin is null then null else round(p.gross_margin * flat.rate, 2) end as amount,
    p.commission_date as close_date
  from prepared p
  left join lateral (
    select r.rate
    from public.crm_commission_rates r
    where r.plan = 'flat'
      and lower(r.rep) = lower(coalesce(p.closer_rep, 'Rich'))
      and r.effective_from <= coalesce(p.commission_date, current_date)
      and (r.effective_to is null or r.effective_to >= coalesce(p.commission_date, current_date))
    order by r.effective_from desc
    limit 1
  ) flat on true
  where p.commission_date >= p_start
    and p.commission_date <= p_end
    and flat.rate is not null
    and p.gross_margin is not null;
$$;

revoke all on function public.l10_commission_week_rows(date, date) from public, anon, authenticated;
revoke all on function public.l10_scorecard_live() from public, anon;
grant execute on function public.l10_scorecard_live() to authenticated;

comment on function public.l10_scorecard_live() is
  'Weekly Flexible, Rigid, Pipeline, Close rate, and Commission totals from QuickBooks invoices and CRM deals. Per-person commission rates and amounts only for Rich, Dan, and Josh.';
