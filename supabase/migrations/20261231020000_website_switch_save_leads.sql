-- Allow the Switch & Save calculator to insert quote leads.

alter table public.website_tool_leads drop constraint if exists website_tool_leads_tool_chk;
alter table public.website_tool_leads
  add constraint website_tool_leads_tool_chk
  check (tool in (
    'calculator', 'box-size', 'pallet-builder', 'hub',
    'bag-calculator', 'truck-load', 'delivery-zone',
    'unit-converter', 'box-calculator', 'pallet-calculator', 'truck-load-builder',
    'questionnaire', 'pack-my-pallet', 'epr-fee-estimator', 'switch-and-save'
  ));

drop policy if exists website_tool_leads_anon_insert on public.website_tool_leads;
create policy website_tool_leads_anon_insert
  on public.website_tool_leads
  for insert
  to anon, authenticated
  with check (
    intent in ('save', 'pdf', 'quote')
    and tool in (
      'calculator', 'box-size', 'pallet-builder', 'hub',
      'bag-calculator', 'truck-load', 'delivery-zone',
      'unit-converter', 'box-calculator', 'pallet-calculator', 'truck-load-builder',
      'questionnaire', 'pack-my-pallet', 'epr-fee-estimator', 'switch-and-save'
    )
    and company_id is null
    and deal_id is null
  );
