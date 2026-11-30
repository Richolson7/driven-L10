-- One-time repair. Do not run this until the PREVIEW selects have been read.
-- Safe to run again: a deal that is no longer House is left alone, and a
-- line that already has a unit cost is left alone.
--
-- 1. Commission reads crm_deals.sales_rep first. Some won deals say House
--    while the quote header (crm_quotes.rep, or custom._quote.rep) says
--    the rep who actually owns the quote. Set the deal to that quote rep.
-- 2. Some crm_deal_lines.vendor_price values are blank even though the
--    quote JSON on the deal still has the cost. Copy that cost onto the
--    blank line. Do not replace a cost that is already stored, including 0.
--
-- This file does not change triggers. Apply
-- supabase/migrations/20261124150000_save_unit_cost_for_hidden_cost_roles.sql
-- first, so a later save does not clear a cost this script just restored.
-- GitHub Pages does not run this file.

-- ===== PREVIEW (read only) =====

-- Deals that say House and have a different rep on the quote.
select d.id as deal_id,
       d.description,
       d.stage,
       d.sales_rep as deal_rep,
       q.id as quote_id,
       q.rep as quote_table_rep,
       d.custom #>> '{_quote,rep}' as quote_json_rep,
       case
         when nullif(btrim(q.rep), '') is not null
              and lower(btrim(q.rep)) <> 'house' then btrim(q.rep)
         when nullif(btrim(d.custom #>> '{_quote,rep}'), '') is not null
              and lower(btrim(d.custom #>> '{_quote,rep}')) <> 'house'
           then btrim(d.custom #>> '{_quote,rep}')
         else null
       end as rep_to_set
from public.crm_deals d
left join lateral (
  select qq.id, qq.rep
  from public.crm_quotes qq
  where qq.deal_id = d.id
  order by
    case
      when nullif(btrim(qq.rep), '') is not null and lower(btrim(qq.rep)) <> 'house' then 0
      else 1
    end,
    qq.id
  limit 1
) q on true
where lower(btrim(coalesce(d.sales_rep, ''))) = 'house'
  and (
    (nullif(btrim(q.rep), '') is not null and lower(btrim(q.rep)) <> 'house')
    or (nullif(btrim(d.custom #>> '{_quote,rep}'), '') is not null
        and lower(btrim(d.custom #>> '{_quote,rep}')) <> 'house')
  )
order by d.id;

-- Blank line unit costs that the quote JSON can fill.
select d.id as deal_id,
       d.description,
       l.id as line_id,
       l.position,
       l.description as line_description,
       l.vendor_price as line_cost_now,
       q.ord - 1 as quote_position,
       q.line->>'line_id' as quote_line_id,
       q.line->>'desc' as quote_desc,
       q.line->>'cost' as quote_cost
from public.crm_deals d
join public.crm_deal_lines l on l.deal_id = d.id
cross join lateral jsonb_array_elements(coalesce(d.custom->'_quote'->'lines', '[]'::jsonb))
  with ordinality q(line, ord)
where l.vendor_price is null
  and coalesce(q.line->>'cost', '') ~ '^-?[0-9]+(\.[0-9]+)?$'
  and (
    (coalesce(q.line->>'line_id', '') <> '' and l.id::text = q.line->>'line_id')
    or (coalesce(q.line->>'line_id', '') = '' and l.position = q.ord - 1)
  )
order by d.id, l.position, q.ord;

-- ===== APPLY (idempotent) =====
-- Run this block only after the preview rows look right.

begin;

update public.crm_deals d
set sales_rep = src.rep_to_set
from (
  select d.id,
         case
           when nullif(btrim(q.rep), '') is not null
                and lower(btrim(q.rep)) <> 'house' then btrim(q.rep)
           when nullif(btrim(d.custom #>> '{_quote,rep}'), '') is not null
                and lower(btrim(d.custom #>> '{_quote,rep}')) <> 'house'
             then btrim(d.custom #>> '{_quote,rep}')
           else null
         end as rep_to_set
  from public.crm_deals d
  left join lateral (
    select qq.rep
    from public.crm_quotes qq
    where qq.deal_id = d.id
    order by
      case
        when nullif(btrim(qq.rep), '') is not null and lower(btrim(qq.rep)) <> 'house' then 0
        else 1
      end,
      qq.id
    limit 1
  ) q on true
  where lower(btrim(coalesce(d.sales_rep, ''))) = 'house'
) src
where d.id = src.id
  and src.rep_to_set is not null
  and lower(btrim(coalesce(d.sales_rep, ''))) = 'house'
  and lower(btrim(src.rep_to_set)) <> 'house';

update public.crm_deal_lines l
set vendor_price = src.cost
from (
  select distinct on (l.id)
         l.id as line_id,
         (q.line->>'cost')::numeric as cost
  from public.crm_deals d
  join public.crm_deal_lines l on l.deal_id = d.id
  cross join lateral jsonb_array_elements(coalesce(d.custom->'_quote'->'lines', '[]'::jsonb))
    with ordinality q(line, ord)
  where l.vendor_price is null
    and coalesce(q.line->>'cost', '') ~ '^-?[0-9]+(\.[0-9]+)?$'
    and (
      (coalesce(q.line->>'line_id', '') <> '' and l.id::text = q.line->>'line_id')
      or (coalesce(q.line->>'line_id', '') = '' and l.position = q.ord - 1)
    )
  order by l.id,
           case when l.id::text = q.line->>'line_id' then 0 else 1 end,
           q.ord
) src
where l.id = src.line_id
  and l.vendor_price is null;

commit;
