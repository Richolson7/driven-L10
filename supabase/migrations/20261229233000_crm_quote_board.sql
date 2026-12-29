-- Quote Board stage and free-text products that are not in the catalog yet.
-- Staff RLS already covers crm_quotes, crm_deal_lines, and crm_products.

alter table public.crm_quotes
  add column if not exists board_stage text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'crm_quotes_board_stage_check'
      and conrelid = 'public.crm_quotes'::regclass
  ) then
    alter table public.crm_quotes
      add constraint crm_quotes_board_stage_check
      check (
        board_stage is null or board_stage in (
          'requested',
          'working',
          'vendor_price',
          'sent',
          'follow_up'
        )
      );
  end if;
end $$;

comment on column public.crm_quotes.board_stage is
  'Quote Board column: requested, working, vendor_price, sent, or follow_up.';

update public.crm_quotes q
set board_stage = case
  when d.stage = 'quote_sent' then 'sent'
  else 'working'
end
from public.crm_deals d
where d.id = q.deal_id
  and q.board_stage is null
  and d.stage in ('working_on_quote', 'quote_sent');

alter table public.crm_deal_lines
  add column if not exists new_product boolean not null default false;

alter table public.crm_deal_lines
  add column if not exists spec text;

comment on column public.crm_deal_lines.new_product is
  'True when the quote line is a free-text product that is not in the product list or QuickBooks yet.';

comment on column public.crm_deal_lines.spec is
  'Spec typed for a new product before it is added to the product list.';

update public.crm_deal_lines l
set new_product = true
from public.crm_deals d
where d.id = l.deal_id
  and d.stage in ('working_on_quote', 'quote_sent')
  and l.product_id is null
  and coalesce(btrim(l.description), '') <> ''
  and coalesce(btrim(l.qb_item_id), '') = '';
