-- Link QBO invoice 20547 to Nelson Jameson (crm_companies id 171, owner Rich)
-- and default House or blank closer invoices to Rich at 20%.
-- Landon-owned orders stay on Landon. Access rules are unchanged.

create table if not exists public.crm_qb_invoices_backup_20261229 as
  table public.crm_qb_invoices;

alter table public.crm_qb_invoices_backup_20261229 enable row level security;
revoke all on table public.crm_qb_invoices_backup_20261229 from anon, authenticated, public;

update public.crm_qb_invoices
set company_id = 171
where qb_invoice_id = '17796'
  and doc_number = '20547'
  and company_id is null;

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
         coalesce(o.company_id, inv.company_id) as company_id,
         o.description,
         o.customer_po_number,
         o.close_date,
         o.qb_invoice_id,
         o.sales_rep,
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
           private.commission_flat_rep(c.owner, coalesce(inv.txn_date, o.close_date)),
           private.commission_flat_rep('Rich', coalesce(inv.txn_date, o.close_date))
         ) as closer_rep,
         coalesce(
           private.commission_setter_rep(c.booked_by, coalesce(inv.txn_date, o.close_date)),
           private.commission_setter_rep(c.owner, coalesce(inv.txn_date, o.close_date))
         ) as setter_rep,
         coalesce(c.name, inv.customer_name) as customer
  from orders o
  left join public.crm_deals d on d.id = o.deal_id
  left join money m on m.deal_id = o.deal_id
  left join quote_rep qr on qr.deal_id = o.deal_id
  left join public.crm_qb_invoices inv on inv.qb_invoice_id = o.qb_invoice_id
  left join lateral private.qb_invoice_money(o.qb_invoice_id) im on o.qb_invoice_id is not null
  left join public.crm_companies c on c.id = coalesce(o.company_id, inv.company_id)
),
deduped as (
  select p.*
  from (
    select prepared.*,
           row_number() over (
             partition by coalesce(prepared.qb_invoice_id, 'deal:' || coalesce(prepared.deal_id::text, prepared.invoice_number, ''))
             order by (prepared.closer_rep is not null) desc, prepared.deal_id nulls last
           ) as rn
    from prepared
  ) p
  where p.rn = 1
),
firsts as (
  select company_id, min(commission_date) as first_close
  from deduped
  where company_id is not null and commission_date is not null
  group by company_id
),
base as (
  select 'closer'::text as kind,
         coalesce(p.closer_rep, 'Rich') as rep,
         p.deal_id, p.company_id, p.customer, p.description, p.customer_po_number,
         p.invoice_number, p.sale, p.vendor_cost, p.gross_margin, p.commission_date as close_date,
         flat.rate as rate,
         case when flat.rate is not null then 'flat' else null end as plan,
         p.qb_invoice_id
  from deduped p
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
  union all
  select 'setter'::text,
         p.setter_rep,
         p.deal_id, p.company_id, p.customer, p.description, p.customer_po_number,
         p.invoice_number, p.sale, p.vendor_cost, p.gross_margin, p.commission_date,
         tier.rate,
         'setter_tier',
         p.qb_invoice_id
  from deduped p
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
  'One commission row per invoice or won order and plan. Duplicate deals on the same invoice keep one row. House or blank closers default to Rich at 20%. Landon stays on orders he owns. Setter is booked_by, then owner when that person has a setter plan. Payable when the CRM payment or QuickBooks invoice is paid in full. vendor_cost is null unless full-view. Own-only rows stay limited to that rep.';
