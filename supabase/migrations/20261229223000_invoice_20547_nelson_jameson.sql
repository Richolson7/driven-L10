-- Keep QBO invoice 20547 linked to Nelson Jameson (crm_companies id 171).
-- The hourly rematch was clearing company_id when the QuickBooks customer
-- name did not match a CRM company. Keep an existing company_id when rematch
-- finds no other match. Do not stamp QB customer 375 onto Nelson Jameson,
-- because that QuickBooks name is the combined Versa-Pak/Nelson-Jameson account.

create table if not exists public.crm_qb_invoices_relink_backup_20261229 as
  select qb_invoice_id, doc_number, company_id, deal_id, customer_name, qb_customer_id
  from public.crm_qb_invoices
  where qb_invoice_id = '17796';

alter table public.crm_qb_invoices_relink_backup_20261229 enable row level security;
revoke all on table public.crm_qb_invoices_relink_backup_20261229 from anon, authenticated, public;

update public.crm_qb_invoices
set company_id = 171
where qb_invoice_id = '17796'
  and doc_number = '20547';

create or replace function private.crm_qb_rematch()
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  r record;
  v_assigned int := 0;
  v_out jsonb;
begin
  -- 1. vendors: CRM supplier rows <- QB vendor ids (name match, only fill blanks)
  update public.crm_vendors v
     set qb_vendor_id = m.qb_vendor_id, updated_at = now()
    from (select distinct on (c.id) c.id, c.qb_vendor_id
            from (select distinct on (b.qb_vendor_id) b.qb_vendor_id, v2.id
                    from (select distinct qb_vendor_id, vendor_name from public.crm_vendor_bills
                           where source = 'quickbooks' and qb_vendor_id is not null) b
                    join public.crm_vendors v2
                      on v2.qb_vendor_id is null and private.qb_norm(v2.supplier) = private.qb_norm(b.vendor_name)
                   order by b.qb_vendor_id, v2.active desc, v2.id) c
           order by c.id, c.qb_vendor_id) m
   where v.id = m.id and v.qb_vendor_id is null
     and not exists (select 1 from public.crm_vendors v3 where v3.qb_vendor_id = m.qb_vendor_id);

  -- 1b. vendors: prefix match (e.g. 'Specialty Pallet + Crate (SPC)' ~ 'Specialty Pallet + Crate,'), unique only
  update public.crm_vendors v
     set qb_vendor_id = m.qb_vendor_id, updated_at = now()
    from (select b.qb_vendor_id, min(v2.id) as id
            from (select distinct qb_vendor_id, vendor_name from public.crm_vendor_bills
                   where source = 'quickbooks' and qb_vendor_id is not null) b
            join public.crm_vendors v2
              on v2.qb_vendor_id is null and length(private.qb_norm(b.vendor_name)) >= 6
             and length(private.qb_norm(v2.supplier)) >= 6
             and (private.qb_norm(v2.supplier) like private.qb_norm(b.vendor_name) || '%'
                  or private.qb_norm(b.vendor_name) like private.qb_norm(v2.supplier) || '%')
           where not exists (select 1 from public.crm_vendors v3 where v3.qb_vendor_id = b.qb_vendor_id)
           group by b.qb_vendor_id
          having count(distinct private.qb_norm(v2.supplier)) = 1) m
   where v.id = m.id and v.qb_vendor_id is null;

  -- manual vendor links from the unmatched queue
  update public.crm_vendors v set qb_vendor_id = u.payload->>'qb_vendor_id', updated_at = now()
    from public.crm_qb_unmatched u
   where u.entity = 'bill' and u.linked_vendor_id = v.id and v.qb_vendor_id is null
     and u.payload ? 'qb_vendor_id'
     and not exists (select 1 from public.crm_vendors v3 where v3.qb_vendor_id = u.payload->>'qb_vendor_id');

  update public.crm_vendor_bills b
     set vendor_id = (select min(v.id) from public.crm_vendors v where v.qb_vendor_id = b.qb_vendor_id)
   where b.source = 'quickbooks';

  -- 2. customers: CRM companies <- QB customer ids (unique name match, only fill blanks)
  update public.crm_companies c
     set qb_customer_id = i.qb_customer_id, updated_at = now()
    from (select qb_customer_id, min(customer_name) customer_name
            from public.crm_qb_invoices group by qb_customer_id) i
   where c.qb_customer_id is null
     and private.qb_norm(c.name) = private.qb_norm(i.customer_name)
     and (select count(*) from public.crm_companies c2
           where private.qb_norm(c2.name) = private.qb_norm(i.customer_name)) = 1
     and not exists (select 1 from public.crm_companies c3 where c3.qb_customer_id = i.qb_customer_id);

  -- 2a. manual customer links from the unmatched queue -> remember the QB customer id on the company
  update public.crm_companies c set qb_customer_id = u.payload->>'qb_customer_id', updated_at = now()
    from public.crm_qb_unmatched u
   where u.entity = 'invoice' and u.linked_company_id = c.id and c.qb_customer_id is null
     and u.payload ? 'qb_customer_id'
     and not exists (select 1 from public.crm_companies c3 where c3.qb_customer_id = u.payload->>'qb_customer_id');

  -- 2b. customers: prefix match against customer/prospect companies only (unique)
  update public.crm_companies c
     set qb_customer_id = m.qb_customer_id, updated_at = now()
    from (select i.qb_customer_id, min(c2.id) as id
            from (select qb_customer_id, min(customer_name) customer_name
                    from public.crm_qb_invoices group by qb_customer_id) i
            join public.crm_companies c2
              on c2.qb_customer_id is null and c2.kind in ('customer','prospect')
             and length(private.qb_norm(i.customer_name)) >= 6 and length(private.qb_norm(c2.name)) >= 6
             and (private.qb_norm(c2.name) like private.qb_norm(i.customer_name) || '%'
                  or private.qb_norm(i.customer_name) like private.qb_norm(c2.name) || '%')
           where not exists (select 1 from public.crm_companies c3 where c3.qb_customer_id = i.qb_customer_id)
           group by i.qb_customer_id
          having count(*) = 1) m
   where c.id = m.id and c.qb_customer_id is null;

  -- Keep a manual company link when rematch has no QB customer mapping.
  update public.crm_qb_invoices i
     set company_id = coalesce(
           (select min(u.linked_company_id) from public.crm_qb_unmatched u
             where u.entity = 'invoice' and u.qb_id = i.qb_invoice_id and u.linked_company_id is not null),
           (select min(m.company_id) from public.vmi_qbo_customer_map m where m.qbo_customer_id = i.qb_customer_id),
           (select min(c.id) from public.crm_companies c where c.qb_customer_id = i.qb_customer_id),
           i.company_id);

  update public.crm_vendor_bills b
     set company_id = (select min(c.id) from public.crm_companies c where c.qb_customer_id = b.qb_customer_id)
   where b.source = 'quickbooks' and b.qb_customer_id is not null;

  -- 3. invoice payment status
  update public.crm_qb_invoices i
     set amount_paid = greatest(coalesce(i.total,0) - coalesce(i.balance,0), 0),
         paid_in_full_at = case
           when coalesce(i.balance,0) = 0 and coalesce(i.total,0) > 0 then
             coalesce((select max(p.txn_date) from public.crm_qb_payments p,
                              jsonb_array_elements(p.applied) a
                        where a->>'invoice_id' = i.qb_invoice_id),
                      i.qb_updated_at::date)
           else null end;

  -- 4. bill -> customer invoice (greedy best score). Locked bills keep their manual link.
  update public.crm_vendor_bills set qb_invoice_id = null, match_method = null
   where source = 'quickbooks' and not match_locked;

  -- manual bill links from the unmatched queue (linked_deal_id -> that deal's invoice)
  update public.crm_vendor_bills b
     set qb_invoice_id = i.qb_invoice_id, match_method = 'manual', match_locked = true
    from public.crm_qb_unmatched u join public.crm_qb_invoices i on i.deal_id = u.linked_deal_id
   where u.entity = 'bill' and u.qb_id = b.qb_bill_id and u.linked_deal_id is not null and not b.match_locked;

  drop table if exists _bl; drop table if exists _cand;
  create temp table _bl on commit drop as
    select b.qb_bill_id, b.bill_date, b.bill_number, b.qb_customer_id,
           coalesce(b.product_cost,0) as product_cost,
           array(select distinct l->>'item_id' from jsonb_array_elements(b.lines) l
                  where not coalesce((l->>'is_freight')::boolean,false) and l->>'item_id' is not null) as items
      from public.crm_vendor_bills b
     where b.source = 'quickbooks' and not b.match_locked
       and (coalesce(b.product_cost,0) > 0 or coalesce(b.freight_cost,0) > 0);

  create temp table _cand on commit drop as
  select bl.qb_bill_id, i.qb_invoice_id, bl.product_cost,
         (case when i.doc_number is not null and bl.bill_number ~ ('(^|[^0-9])' || i.doc_number || '([^0-9]|$)') then 1000 else 0 end
          + case when bl.qb_customer_id is not null and bl.qb_customer_id = i.qb_customer_id then 500 else 0 end
          + 50 * (select count(*) from unnest(bl.items) x
                   where x in (select l->>'item_id' from jsonb_array_elements(i.lines) l))
          + case when exists (
                select 1 from public.crm_vendor_bills b2, jsonb_array_elements(b2.lines) bl2
                 where b2.qb_bill_id = bl.qb_bill_id and not coalesce((bl2->>'is_freight')::boolean,false)
                   and (bl2->>'qty')::numeric = (select sum((il->>'qty')::numeric) from jsonb_array_elements(i.lines) il
                                                  where il->>'item_id' = bl2->>'item_id'))
                 then 20 else 0 end) as score,
         abs(i.txn_date - bl.bill_date) as days,
         case when i.doc_number is not null and bl.bill_number ~ ('(^|[^0-9])' || i.doc_number || '([^0-9]|$)') then 'invoice_number_on_bill'
              when bl.qb_customer_id is not null and bl.qb_customer_id = i.qb_customer_id then 'customer_job_on_po'
              else 'item_qty_date' end as method,
         bl.items
    from _bl bl
    join public.crm_qb_invoices i
      on (i.doc_number is not null and bl.bill_number ~ ('(^|[^0-9])' || i.doc_number || '([^0-9]|$)'))
      or (bl.qb_customer_id is not null and bl.qb_customer_id = i.qb_customer_id
          and i.txn_date between bl.bill_date - 75 and bl.bill_date + 45)
      or (cardinality(bl.items) > 0
          and i.txn_date between bl.bill_date - 30 and bl.bill_date + 45
          and exists (select 1 from unnest(bl.items) x
                       where x in (select l->>'item_id' from jsonb_array_elements(i.lines) l)));

  delete from _cand where score < 50;

  for r in select * from _cand order by score desc, days asc, qb_bill_id loop
    continue when exists (select 1 from public.crm_vendor_bills b where b.qb_bill_id = r.qb_bill_id and b.qb_invoice_id is not null);
    if r.method = 'item_qty_date' then
      if r.product_cost > 0 then
        -- an invoice takes one product bill per item
        continue when exists (
          select 1 from public.crm_vendor_bills b, jsonb_array_elements(b.lines) l
           where b.qb_invoice_id = r.qb_invoice_id and coalesce(b.product_cost,0) > 0
             and l->>'item_id' = any(r.items));
      else
        -- freight-only bill: one per invoice
        continue when exists (
          select 1 from public.crm_vendor_bills b
           where b.qb_invoice_id = r.qb_invoice_id and coalesce(b.product_cost,0) = 0 and coalesce(b.freight_cost,0) > 0);
      end if;
    end if;
    update public.crm_vendor_bills set qb_invoice_id = r.qb_invoice_id, match_method = r.method
     where qb_bill_id = r.qb_bill_id;
    v_assigned := v_assigned + 1;
  end loop;

  -- 5. invoice -> CRM deal
  update public.crm_qb_invoices i set deal_id = d.id
    from public.crm_deals d where d.qbo_doc_id = i.qb_invoice_id and coalesce(d.qbo_doc_type,'Invoice') = 'Invoice';

  update public.crm_qb_invoices i set deal_id = u.linked_deal_id
    from public.crm_qb_unmatched u
   where u.entity = 'invoice' and u.qb_id = i.qb_invoice_id and u.linked_deal_id is not null;

  for r in
    select distinct on (d.id) d.id as deal_id, i.qb_invoice_id
      from public.crm_deals d
      join public.crm_qb_invoices i on i.company_id = d.company_id and i.deal_id is null
     where d.qbo_doc_id is null
       and d.stage in ('customer_po','driven_po','shipped','delivered','invoice_sent','paid')
       and coalesce(d.custom->>'_status','open') <> 'lost'
       and i.txn_date >= d.created_at::date - 7
       and length(coalesce(i.customer_po,'')) >= 4
       and length(coalesce(d.customer_po_number,'')) >= 4
       and (lower(d.customer_po_number) = lower(i.customer_po)
            or lower(d.customer_po_number) like lower(i.customer_po) || '%'
            or lower(i.customer_po) like lower(d.customer_po_number) || '%')
     order by d.id, abs(i.txn_date - d.created_at::date)
  loop
    continue when exists (select 1 from public.crm_qb_invoices x where x.qb_invoice_id = r.qb_invoice_id and x.deal_id is not null);
    update public.crm_qb_invoices set deal_id = r.deal_id where qb_invoice_id = r.qb_invoice_id;
  end loop;

  update public.crm_deals d
     set qbo_doc_id = i.qb_invoice_id, qbo_doc_type = 'Invoice', qbo_customer_id = i.qb_customer_id,
         qbo_synced_at = now()
    from public.crm_qb_invoices i
   where i.deal_id = d.id and (d.qbo_doc_id is null or d.qbo_doc_id = i.qb_invoice_id);

  update public.crm_deal_lines l
     set invoice_number = coalesce(nullif(l.invoice_number,''), i.doc_number),
         qb_invoice_id = coalesce(nullif(l.qb_invoice_id,''), i.qb_invoice_id), updated_at = now()
    from public.crm_qb_invoices i
   where i.deal_id = l.deal_id and (coalesce(l.invoice_number,'') = '' or coalesce(l.qb_invoice_id,'') = '');

  -- payments for commissions (never overwrite a manual row)
  insert into public.crm_order_payments as p
         (deal_id, invoice_number, qb_invoice_id, invoice_total, amount_paid, balance_due, paid_in_full_at, payment_source, last_synced_at, updated_at)
  select i.deal_id, i.doc_number, i.qb_invoice_id, i.total, i.amount_paid, i.balance, i.paid_in_full_at, 'quickbooks', now(), now()
    from public.crm_qb_invoices i where i.deal_id is not null
  on conflict (deal_id) do update
     set invoice_number = excluded.invoice_number, qb_invoice_id = excluded.qb_invoice_id,
         invoice_total = excluded.invoice_total, amount_paid = excluded.amount_paid,
         balance_due = excluded.balance_due, paid_in_full_at = excluded.paid_in_full_at,
         last_synced_at = now(), updated_at = now()
   where p.payment_source = 'quickbooks';

  -- 6. bills: deal link
  update public.crm_vendor_bills b set deal_id = i.deal_id
    from public.crm_qb_invoices i where b.qb_invoice_id = i.qb_invoice_id and b.source = 'quickbooks';

  -- 7. POs derived from bill LinkedTxn (connector cannot read PurchaseOrder directly)
  insert into public.crm_vendor_pos as po
         (qb_po_id, po_number, vendor_id, qb_vendor_id, vendor_name, po_date, status, total, deal_id,
          company_id, qb_customer_id, qb_bill_id, qb_invoice_id, match_method, source, last_synced_at)
  select x.po_id,
         (select 'DS-' || substring(b.bill_number from '(?i)DS-?\s*([0-9]{3,6})')),
         b.vendor_id, b.qb_vendor_id, b.vendor_name, null, 'closed', b.total, b.deal_id,
         coalesce(b.company_id, i.company_id), coalesce(b.qb_customer_id, i.qb_customer_id),
         b.qb_bill_id, b.qb_invoice_id, b.match_method, 'quickbooks', now()
    from public.crm_vendor_bills b
    cross join lateral unnest(b.qb_po_ids) as x(po_id)
    left join public.crm_qb_invoices i on i.qb_invoice_id = b.qb_invoice_id
   where b.source = 'quickbooks'
  on conflict (qb_po_id) where qb_po_id is not null and qb_po_id <> '' do update
     set po_number = coalesce(excluded.po_number, po.po_number), vendor_id = excluded.vendor_id,
         qb_vendor_id = excluded.qb_vendor_id, vendor_name = excluded.vendor_name,
         status = excluded.status, total = excluded.total,
         deal_id = coalesce(po.deal_id, excluded.deal_id) , company_id = excluded.company_id,
         qb_customer_id = excluded.qb_customer_id, qb_bill_id = excluded.qb_bill_id,
         qb_invoice_id = excluded.qb_invoice_id, match_method = excluded.match_method, last_synced_at = now()
   where po.source = 'quickbooks';

  update public.crm_vendor_bills b
     set po_number = (select 'DS-' || substring(b.bill_number from '(?i)DS-?\s*([0-9]{3,6})'))
   where b.source = 'quickbooks';

  -- PO lines (feed vendor purchase history / vendor summary)
  delete from public.crm_vendor_po_lines pl using public.crm_vendor_pos po
   where pl.po_id = po.id and po.source = 'quickbooks';
  insert into public.crm_vendor_po_lines (po_id, item, category, qty, unit_cost, amount)
  select po.id, coalesce(l->>'description', l->>'item'),
         nullif(btrim(replace(split_part(l->>'item', ':', 1), '*', '')), ''),
         (l->>'qty')::numeric, (l->>'unit_price')::numeric, (l->>'amount')::numeric
    from public.crm_vendor_pos po
    join public.crm_vendor_bills b on b.qb_bill_id = po.qb_bill_id
    cross join lateral jsonb_array_elements(b.lines) l
   where po.source = 'quickbooks' and coalesce((l->>'amount')::numeric, 0) <> 0;

  -- 8. unmatched queue (rebuilt each run; manual resolutions kept)
  delete from public.crm_qb_unmatched where resolved_at is null and payload->>'src' = 'qb_sync';

  insert into public.crm_qb_unmatched as u (entity, qb_id, external_number, name, payload, reason)
  select entity, qb_id, ext, name, payload, string_agg(reason, '; ' order by reason)
    from (
      select 'invoice' entity, i.qb_invoice_id qb_id, i.doc_number ext, i.customer_name name,
             jsonb_build_object('src','qb_sync','qb_customer_id',i.qb_customer_id,'txn_date',i.txn_date,'total',i.total,'customer_po',i.customer_po) payload,
             'QB customer is not linked to a CRM company' reason
        from public.crm_qb_invoices i where i.company_id is null
      union all
      select 'invoice', i.qb_invoice_id, i.doc_number, i.customer_name,
             jsonb_build_object('src','qb_sync','qb_customer_id',i.qb_customer_id,'txn_date',i.txn_date,'total',i.total,'customer_po',i.customer_po),
             'No vendor bill/PO matched - margin is an item-cost estimate or unknown'
        from public.crm_qb_invoices i
       where coalesce(i.total,0) > 0
         and not exists (select 1 from public.crm_vendor_bills b where b.qb_invoice_id = i.qb_invoice_id)
      union all
      select 'bill', b.qb_bill_id, coalesce(b.po_number, b.bill_number), b.vendor_name,
             jsonb_build_object('src','qb_sync','qb_vendor_id',b.qb_vendor_id,'bill_date',b.bill_date,'total',b.total,'qb_po_ids',b.qb_po_ids),
             'PO/bill not tied to a customer job (no customer:job on the PO, no invoice # on the bill, no item+qty+date match)'
        from public.crm_vendor_bills b
       where b.source = 'quickbooks' and b.qb_invoice_id is null
      union all
      select 'bill', b.qb_bill_id, coalesce(b.po_number, b.bill_number), b.vendor_name,
             jsonb_build_object('src','qb_sync','qb_vendor_id',b.qb_vendor_id,'bill_date',b.bill_date,'total',b.total,'qb_po_ids',b.qb_po_ids),
             'QB vendor is not in the CRM vendor list'
        from public.crm_vendor_bills b
       where b.source = 'quickbooks' and b.vendor_id is null
    ) q
   group by entity, qb_id, ext, name, payload
  on conflict (entity, qb_id) do nothing;

  select jsonb_build_object(
    'invoices', (select count(*) from public.crm_qb_invoices),
    'invoices_with_company', (select count(*) from public.crm_qb_invoices where company_id is not null),
    'invoices_with_deal', (select count(*) from public.crm_qb_invoices where deal_id is not null),
    'invoices_with_bill_cost', (select count(distinct qb_invoice_id) from public.crm_vendor_bills where qb_invoice_id is not null),
    'payments', (select count(*) from public.crm_qb_payments),
    'bills', (select count(*) from public.crm_vendor_bills where source = 'quickbooks'),
    'bills_matched_to_invoice', (select count(*) from public.crm_vendor_bills where source = 'quickbooks' and qb_invoice_id is not null),
    'bills_with_crm_vendor', (select count(*) from public.crm_vendor_bills where source = 'quickbooks' and vendor_id is not null),
    'pos', (select count(*) from public.crm_vendor_pos where source = 'quickbooks'),
    'pos_linked_to_job', (select count(*) from public.crm_vendor_pos where source = 'quickbooks' and qb_invoice_id is not null),
    'order_payments', (select count(*) from public.crm_order_payments where payment_source = 'quickbooks'),
    'unmatched_open', (select count(*) from public.crm_qb_unmatched where resolved_at is null),
    'assigned_this_run', v_assigned)
  into v_out;
  return v_out;
end
$function$;
