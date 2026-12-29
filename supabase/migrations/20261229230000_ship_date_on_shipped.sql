-- Ship date is required when a deal moves to Shipped, not when it moves to Driven PO.
-- Existing vendor PO numbers stay on the deal and are copied into the vendor invoice
-- field only when that invoice number is still blank.

update public.crm_stages
set required_fields = array['driven_po_url']::text[]
where key = 'driven_po';

update public.crm_stages
set required_fields = array['est_ship_date', 'est_delivery_date']::text[]
where key = 'shipped';

update public.crm_deals
set custom = coalesce(custom, '{}'::jsonb) || jsonb_build_object('_vendor_invoice', vendor_po_number)
where coalesce(vendor_po_number, '') <> ''
  and coalesce(custom ->> '_vendor_invoice', '') = '';
