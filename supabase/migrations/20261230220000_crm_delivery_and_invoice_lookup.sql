-- Quote delivery type and a staff-readable QuickBooks invoice number lookup.
-- delivery_method already exists on crm_deals as own_truck or carrier.
-- Vendor Ship is added. Existing rows stay null (Not set).
-- crm_deals_safe is recreated so the CRM can read delivery_method.
-- crm_deal_invoice_docs exposes only deal_id and doc_number to the CRM team.
-- Totals, balances, and customer names stay on crm_qb_invoices.

alter table public.crm_deals drop constraint if exists crm_deals_delivery_method;
alter table public.crm_deals add constraint crm_deals_delivery_method
  check (
    delivery_method is null
    or delivery_method = any (array['own_truck'::text, 'carrier'::text, 'vendor_ship'::text])
  );

comment on column public.crm_deals.delivery_method is
  'How the order is delivered: own_truck (In-House Delivery), carrier (3rd Party Ship), or vendor_ship (Vendor Ship). Null means Not set.';

drop view if exists public.crm_deals_safe;
create view public.crm_deals_safe
with (security_invoker = false) as
select (jsonb_populate_record(null::public.crm_deals, masked.j)).*
from (
  select case
    when private.commission_sees_cost() then to_jsonb(d)
    else to_jsonb(d) || jsonb_build_object(
      'vendor_price_per_unit', null,
      'freight', null,
      'line_cost', null,
      'gross_margin', null,
      'margin_pct', null,
      'custom', private.strip_quote_cost(d.custom)
    )
  end as j
  from public.crm_deals d
  where private.is_crm_team()
) masked;

grant select on public.crm_deals_safe to authenticated;
revoke all on public.crm_deals_safe from anon, public;

drop view if exists public.crm_deal_invoice_docs;
create view public.crm_deal_invoice_docs
with (security_invoker = false) as
select i.deal_id, i.doc_number
from public.crm_qb_invoices i
where i.deal_id is not null
  and coalesce(i.doc_number, '') <> ''
  and (select private.is_crm_team());

grant select on public.crm_deal_invoice_docs to authenticated;
revoke all on public.crm_deal_invoice_docs from anon, public;
