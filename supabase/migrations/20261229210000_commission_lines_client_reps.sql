-- Fix commission lines so invoiced orders calculate, add Amber as a setter,
-- and end Patrick's setter rate on his last day. Rates for Landon, Rich, and
-- Annie are unchanged. Access stays on crm_commission_access.

-- ---------------------------------------------------------------------------
-- Backups before data changes
-- ---------------------------------------------------------------------------

create table if not exists public.crm_commission_rates_backup_20261229 as
  table public.crm_commission_rates;
create table if not exists public.crm_commission_access_backup_20261229 as
  table public.crm_commission_access;
create table if not exists public.crm_commission_setter_tiers_backup_20261229 as
  table public.crm_commission_setter_tiers;
create table if not exists public.crm_companies_commission_backup_20261229 as
  select id, name, kind, owner, booked_by, archived_at, updated_at
  from public.crm_companies;
create table if not exists public.crm_team_backup_20261229 as
  table public.crm_team;

alter table public.crm_commission_rates_backup_20261229 enable row level security;
alter table public.crm_commission_access_backup_20261229 enable row level security;
alter table public.crm_commission_setter_tiers_backup_20261229 enable row level security;
alter table public.crm_companies_commission_backup_20261229 enable row level security;
alter table public.crm_team_backup_20261229 enable row level security;

revoke all on table public.crm_commission_rates_backup_20261229 from anon, authenticated, public;
revoke all on table public.crm_commission_access_backup_20261229 from anon, authenticated, public;
revoke all on table public.crm_commission_setter_tiers_backup_20261229 from anon, authenticated, public;
revoke all on table public.crm_companies_commission_backup_20261229 from anon, authenticated, public;
revoke all on table public.crm_team_backup_20261229 from anon, authenticated, public;

-- ---------------------------------------------------------------------------
-- Rate and setter assignment changes
-- ---------------------------------------------------------------------------

update public.crm_commission_rates
set effective_to = date '2026-12-04',
    notes = coalesce(notes, '') || ' Ended 2026-12-04, Patrick''s last day.'
where lower(rep) = 'patrick'
  and plan = 'setter_tier'
  and effective_to is null;

insert into public.crm_commission_rates (rep, plan, basis, rate, effective_from, notes)
select 'Amber', 'setter_tier', 'gross_margin', null, date '2026-12-05',
       'Setter tiers on gross margin by invoice amount. Same tiers as Annie.'
where not exists (
  select 1 from public.crm_commission_rates r
  where lower(r.rep) = 'amber' and r.plan = 'setter_tier'
);

-- Patrick's 35 former accounts: owner moved Patrick -> House -> Amber on 2026-12-29.
-- booked_by was never set, so setter commission never attached. The duplicate
-- National Polymers row stayed House; put that owner back on Amber as well.
-- The booked_by trigger requires a full-view JWT, which a migration does not have.
alter table public.crm_companies disable trigger crm_companies_booked_by;

update public.crm_companies c
set booked_by = 'Amber',
    owner = case
      when c.id = 85 and lower(coalesce(c.owner, '')) in ('', 'house', 'patrick') then 'Amber'
      else c.owner
    end
where c.id in (
  select cl.record_id
  from public.crm_change_log cl
  where cl.table_name = 'crm_companies'
    and cl.field = 'owner'
    and cl.old_value = 'Patrick'
    and cl.new_value = 'House'
)
and (c.booked_by is null or btrim(c.booked_by) = '' or lower(c.booked_by) = 'patrick');

-- Annie's setter assignment was also blank. Use the owner field when it is Annie.
update public.crm_companies
set booked_by = 'Annie'
where lower(coalesce(owner, '')) = 'annie'
  and (booked_by is null or btrim(booked_by) = '');

alter table public.crm_companies enable trigger crm_companies_booked_by;

update public.crm_team
set active = false
where lower(name) = 'patrick'
   or lower(coalesce(email, '')) = 'logistics@drivensol.com';

update public.crm_commission_access
set active = false
where lower(email) = 'logistics@drivensol.com'
   or lower(coalesce(rep_name, '')) = 'patrick';

comment on column public.crm_companies.booked_by is
  'Setter who booked this customer (rep name, Annie or Amber). Editable only by commission full-view users.';

-- ---------------------------------------------------------------------------
-- Invoice money, without the cost-see gate. The commission view is definer
-- and still hides vendor_cost unless the caller is full-view.
-- ---------------------------------------------------------------------------

create or replace function private.qb_invoice_money(p_qb_invoice_id text)
returns table (
  revenue numeric,
  vendor_cost numeric,
  gross_margin numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  with bl as (
    select b.qb_invoice_id,
           l.value ->> 'item_id' as item_id,
           coalesce((l.value ->> 'is_freight')::boolean, false) as is_freight,
           coalesce((l.value ->> 'qty')::numeric, 0) as qty,
           coalesce((l.value ->> 'amount')::numeric, 0) as amount
    from public.crm_vendor_bills b
    cross join lateral jsonb_array_elements(coalesce(b.lines, '[]'::jsonb)) l(value)
    where b.qb_invoice_id = p_qb_invoice_id
  ),
  il as (
    select i.qb_invoice_id,
           l.value ->> 'item_id' as item_id,
           coalesce((l.value ->> 'qty')::numeric, 0) as qty,
           coalesce((l.value ->> 'amount')::numeric, 0) as amount,
           it.purchase_cost,
           coalesce(it.name, '') like 'Freight/Shipping%' as is_freight,
           coalesce(it.name, '') ilike 'Commission:%' as is_zero_cost
    from public.crm_qb_invoices i
    cross join lateral jsonb_array_elements(coalesce(i.lines, '[]'::jsonb)) l(value)
    left join public.crm_qb_items it on it.qb_item_id = (l.value ->> 'item_id')
    where i.qb_invoice_id = p_qb_invoice_id
      and coalesce(it.name, '') not ilike '%late fee%'
  ),
  unit as (
    select bl.item_id,
           coalesce(
             sum(bl.amount) filter (where bl.amount > 0) / nullif(sum(bl.qty) filter (where bl.amount > 0), 0),
             case when count(*) filter (where bl.amount = 0) > 0 then 0 else null end
           ) as unit_cost
    from bl
    where not bl.is_freight and bl.qty > 0
    group by bl.item_id
  ),
  lc as (
    select sum(il.amount) as revenue,
           sum(
             case
               when u.unit_cost is not null then round(il.qty * u.unit_cost, 2)
               when il.is_freight or il.is_zero_cost or il.amount = 0 then 0
               when il.purchase_cost > 0 then round(il.qty * il.purchase_cost, 2)
               else null
             end
           ) as line_cost,
           bool_and(u.unit_cost is not null or il.is_freight or il.is_zero_cost or il.amount = 0 or il.purchase_cost > 0) as all_costed
    from il
    left join unit u on u.item_id = il.item_id
  ),
  extra as (
    select sum(bl.amount) filter (where bl.is_freight) as freight_cost,
           sum(bl.amount) filter (
             where not bl.is_freight
               and not exists (select 1 from il where il.item_id = bl.item_id)
           ) as other_cost
    from bl
  )
  select
    coalesce(lc.revenue, i.total, 0) as revenue,
    case
      when lc.all_costed or coalesce(extra.other_cost, 0) > 0
        then coalesce(lc.line_cost, 0) + coalesce(extra.freight_cost, 0) + coalesce(extra.other_cost, 0)
      else null
    end as vendor_cost,
    case
      when lc.all_costed or coalesce(extra.other_cost, 0) > 0
        then round(coalesce(lc.revenue, i.total, 0) - (coalesce(lc.line_cost, 0) + coalesce(extra.freight_cost, 0) + coalesce(extra.other_cost, 0)), 2)
      else null
    end as gross_margin
  from public.crm_qb_invoices i
  left join lc on true
  left join extra on true
  where i.qb_invoice_id = p_qb_invoice_id;
$$;

revoke all on function private.qb_invoice_money(text) from public, anon, authenticated;

create or replace function private.commission_flat_rep(p_name text, p_on date)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.rep
  from public.crm_commission_rates r
  where r.plan = 'flat'
    and lower(r.rep) = lower(btrim(coalesce(p_name, '')))
    and r.effective_from <= coalesce(p_on, current_date)
    and (r.effective_to is null or r.effective_to >= coalesce(p_on, current_date))
  order by r.effective_from desc
  limit 1;
$$;

revoke all on function private.commission_flat_rep(text, date) from public, anon, authenticated;

create or replace function private.commission_setter_rep(p_name text, p_on date)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.rep
  from public.crm_commission_rates r
  where r.plan = 'setter_tier'
    and lower(r.rep) = lower(btrim(coalesce(p_name, '')))
    and r.effective_from <= coalesce(p_on, current_date)
    and (r.effective_to is null or r.effective_to >= coalesce(p_on, current_date))
  order by r.effective_from desc
  limit 1;
$$;

revoke all on function private.commission_setter_rep(text, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Commission lines: CRM won orders plus QuickBooks invoices that are not
-- already represented by a deal. House / blank reps fall through to the quote
-- rep, line rep, then the company owner when that person has a flat rate.
-- ---------------------------------------------------------------------------

create or replace view public.crm_commission_lines
with (security_invoker = false) as
with deal_invoice as (
  select d.id as deal_id,
         coalesce(
           nullif(d.qbo_doc_id, ''),
           (select p.qb_invoice_id from public.crm_order_payments p where p.deal_id = d.id and coalesce(p.qb_invoice_id, '') <> '' limit 1),
           (select i.qb_invoice_id from public.crm_qb_invoices i where i.deal_id = d.id limit 1),
           (select i.qb_invoice_id
              from public.crm_deal_lines l
              join public.crm_qb_invoices i on i.doc_number = l.invoice_number
             where l.deal_id = d.id and coalesce(l.invoice_number, '') <> ''
             limit 1)
         ) as qb_invoice_id
  from public.crm_deals d
),
won as (
  select d.id as deal_id,
         d.company_id,
         d.sales_rep,
         d.description,
         d.customer_po_number,
         d.stage,
         coalesce(nullif(d.custom ->> '_won_at', ''), d.stage_changed_at::date::text)::date as close_date,
         di.qb_invoice_id
  from public.crm_deals d
  left join deal_invoice di on di.deal_id = d.id
  where d.stage = any (array['customer_po','driven_po','shipped','delivered','invoice_sent','paid'])
    and coalesce(d.custom ->> '_status', 'open') <> 'lost'
    and private.is_crm_team()
),
invoice_only as (
  select null::bigint as deal_id,
         i.company_id,
         null::text as sales_rep,
         coalesce(i.customer_name, i.doc_number) as description,
         i.customer_po as customer_po_number,
         'invoice'::text as stage,
         i.txn_date as close_date,
         i.qb_invoice_id
  from public.crm_qb_invoices i
  where private.is_crm_team()
    and not exists (
      select 1 from deal_invoice di where di.qb_invoice_id = i.qb_invoice_id
    )
    and not exists (
      select 1
      from public.crm_deal_lines l
      join public.crm_deals d on d.id = l.deal_id
      where l.invoice_number = i.doc_number
        and d.stage = any (array['customer_po','driven_po','shipped','delivered','invoice_sent','paid'])
        and coalesce(d.custom ->> '_status', 'open') <> 'lost'
    )
),
orders as (
  select * from won
  union all
  select * from invoice_only
),
firsts as (
  select company_id, min(close_date) as first_close
  from orders
  where company_id is not null and close_date is not null
  group by company_id
),
lines as (
  select l.deal_id,
         sum(case when l.sell_price is null or l.quantity is null then null else round(l.sell_price * l.quantity, 2) end) as invoice_amount,
         sum(case when l.vendor_price is null or l.quantity is null then null else round(l.vendor_price * l.quantity, 2) end) as vendor_cost,
         sum(case
               when l.sell_price is null or l.quantity is null then null
               when l.vendor_price is null or l.quantity is null then null
               else round(round(l.sell_price * l.quantity, 2) - (round(l.vendor_price * l.quantity, 2) + coalesce(l.freight, 0)), 2)
             end) as gross_margin,
         bool_or(l.freight is not null) as any_freight,
         min(l.invoice_number) filter (where coalesce(l.invoice_number, '') <> '') as invoice_number,
         (array_agg(l.sales_rep order by l.position) filter (where coalesce(btrim(l.sales_rep), '') <> ''))[1] as line_rep
  from public.crm_deal_lines l
  group by l.deal_id
),
money as (
  select d.id as deal_id,
         case
           when lc.deal_id is not null then lc.invoice_amount
           when d.price_per_unit is null or d.quantity is null then null
           else round(d.price_per_unit * d.quantity, 2)
         end as invoice_amount,
         case
           when lc.deal_id is not null then lc.vendor_cost
           when d.vendor_price_per_unit is null or coalesce(d.vendor_quantity, d.quantity) is null then null
           else round(d.vendor_price_per_unit * coalesce(d.vendor_quantity, d.quantity), 2)
         end as vendor_cost,
         case
           when lc.deal_id is not null and lc.gross_margin is not null then round(lc.gross_margin - case when lc.any_freight then 0 else coalesce(d.freight, 0) end, 2)
           when lc.deal_id is not null then null
           when d.price_per_unit is null or d.quantity is null or d.vendor_price_per_unit is null then null
           else round(round(d.price_per_unit * d.quantity, 2) - (round(d.vendor_price_per_unit * coalesce(d.vendor_quantity, d.quantity), 2) + coalesce(d.freight, 0)), 2)
         end as gross_margin,
         lc.invoice_number,
         lc.line_rep
  from public.crm_deals d
  left join lines lc on lc.deal_id = d.id
),
quote_rep as (
  select distinct on (q.deal_id) q.deal_id, q.rep
  from public.crm_quotes q
  where nullif(btrim(q.rep), '') is not null
  order by q.deal_id, q.id
),
prepared as (
  select o.deal_id,
         o.company_id,
         o.description,
         o.customer_po_number,
         o.close_date,
         o.qb_invoice_id,
         coalesce(inv.doc_number, m.invoice_number) as invoice_number,
         coalesce(im.revenue, m.invoice_amount, inv.total) as sale,
         coalesce(im.vendor_cost, m.vendor_cost) as vendor_cost,
         coalesce(im.gross_margin, m.gross_margin, d.gross_margin) as gross_margin,
         coalesce(inv.txn_date, o.close_date) as commission_date,
         coalesce(
           private.commission_flat_rep(o.sales_rep, coalesce(inv.txn_date, o.close_date)),
           private.commission_flat_rep(qr.rep, coalesce(inv.txn_date, o.close_date)),
           private.commission_flat_rep(d.custom #>> '{_quote,rep}', coalesce(inv.txn_date, o.close_date)),
           private.commission_flat_rep(m.line_rep, coalesce(inv.txn_date, o.close_date)),
           private.commission_flat_rep(c.owner, coalesce(inv.txn_date, o.close_date))
         ) as closer_rep,
         coalesce(
           private.commission_setter_rep(c.booked_by, coalesce(inv.txn_date, o.close_date)),
           private.commission_setter_rep(c.owner, coalesce(inv.txn_date, o.close_date))
         ) as setter_rep,
         c.name as customer
  from orders o
  left join public.crm_deals d on d.id = o.deal_id
  left join money m on m.deal_id = o.deal_id
  left join quote_rep qr on qr.deal_id = o.deal_id
  left join public.crm_qb_invoices inv on inv.qb_invoice_id = o.qb_invoice_id
  left join lateral private.qb_invoice_money(o.qb_invoice_id) im on o.qb_invoice_id is not null
  left join public.crm_companies c on c.id = o.company_id
),
base as (
  select 'closer'::text as kind,
         p.closer_rep as rep,
         p.deal_id, p.company_id, p.customer, p.description, p.customer_po_number,
         p.invoice_number, p.sale, p.vendor_cost, p.gross_margin, p.commission_date as close_date,
         flat.rate as rate,
         case when flat.rate is not null then 'flat' else null end as plan,
         p.qb_invoice_id
  from prepared p
  left join lateral (
    select r.rate
    from public.crm_commission_rates r
    where r.plan = 'flat'
      and lower(r.rep) = lower(p.closer_rep)
      and r.effective_from <= coalesce(p.commission_date, current_date)
      and (r.effective_to is null or r.effective_to >= coalesce(p.commission_date, current_date))
    order by r.effective_from desc
    limit 1
  ) flat on true
  where p.closer_rep is not null
  union all
  select 'setter'::text,
         p.setter_rep,
         p.deal_id, p.company_id, p.customer, p.description, p.customer_po_number,
         p.invoice_number, p.sale, p.vendor_cost, p.gross_margin, p.commission_date,
         tier.rate,
         'setter_tier',
         p.qb_invoice_id
  from prepared p
  join firsts f on f.company_id = p.company_id
  left join lateral (
    select t.rate
    from public.crm_commission_setter_tiers t
    where (t.min_invoice is null or (t.min_inclusive and p.sale >= t.min_invoice) or (not t.min_inclusive and p.sale > t.min_invoice))
      and (t.max_invoice is null or (t.max_inclusive and p.sale <= t.max_invoice) or (not t.max_inclusive and p.sale < t.max_invoice))
    order by t.sort
    limit 1
  ) tier on true
  where p.setter_rep is not null
    and p.commission_date is not null
    and p.commission_date >= f.first_close
    and p.commission_date <= (f.first_close + interval '6 months')::date
)
select
  b.kind,
  b.rep,
  b.deal_id,
  b.company_id,
  b.customer,
  b.description,
  b.customer_po_number,
  b.invoice_number,
  b.sale,
  case when private.commission_sees_cost() then b.vendor_cost else null end as vendor_cost,
  b.gross_margin,
  b.close_date,
  b.rate,
  b.plan,
  case
    when b.rate is null or b.gross_margin is null then null
    else round(b.gross_margin * b.rate, 2)
  end as commission,
  case
    when mk.status = 'paid' then 'Paid'
    when coalesce(pay.paid_in_full_at, inv.paid_in_full_at) is not null then 'Payable'
    else 'Earned, awaiting full payment'
  end as pay_status,
  coalesce(pay.paid_in_full_at, inv.paid_in_full_at) as paid_in_full_at,
  coalesce(pay.payment_source, case when inv.qb_invoice_id is not null then 'quickbooks' end) as payment_source,
  coalesce(pay.amount_paid, inv.amount_paid) as amount_paid,
  coalesce(pay.balance_due, inv.balance) as balance_due,
  case
    when mk.pay_period is not null then mk.pay_period
    when coalesce(pay.paid_in_full_at, inv.paid_in_full_at) is not null
      then private.next_payroll(coalesce(pay.paid_in_full_at, inv.paid_in_full_at))
    else null
  end as pay_period,
  mk.paid_on as commission_paid_on
from base b
left join public.crm_order_payments pay on pay.deal_id = b.deal_id
left join public.crm_qb_invoices inv on inv.qb_invoice_id = b.qb_invoice_id
left join public.crm_commission_marks mk
  on mk.deal_id = b.deal_id and mk.kind = b.kind and lower(mk.rep) = lower(b.rep)
where private.commission_role() = 'full'
   or (private.commission_role() = 'own' and lower(b.rep) = lower(coalesce(private.commission_rep(), '')));

grant select on public.crm_commission_lines to authenticated;
revoke all on public.crm_commission_lines from anon, public;

comment on view public.crm_commission_lines is
  'One commission row per invoiced or won order and plan. House or blank deal reps fall through to the quote, line, or company owner. Setter is booked_by, then owner when that person has a setter plan. Payable when the CRM payment or QuickBooks invoice is paid in full. vendor_cost is null unless full-view. Own-only rows stay limited to that rep.';
