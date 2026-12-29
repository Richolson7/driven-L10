-- Team scorecard feed for quote time, orders, vendor scores, and Google reviews.
-- No cash, margin, pay, or purchase-order dollars.

create or replace function public.l10_ops_feed()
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
  activity jsonb := '[]'::jsonb;
  deals jsonb := '[]'::jsonb;
  scores jsonb := '[]'::jsonb;
  reviews jsonb := '[]'::jsonb;
  orders jsonb := '[]'::jsonb;
  shipments jsonb := '[]'::jsonb;
  pos jsonb := '{}'::jsonb;
begin
  if caller = '' or not (caller = any (readers)) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.crm_team t
    where t.active is true and lower(t.email) = caller
  ) and caller not in ('drdanyoung79@gmail.com', 'josh@drivensol.com') then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'deal_id', a.deal_id, 'note', a.note, 'at', a.at, 'by_user', a.by_user
  ) order by a.at), '[]'::jsonb)
    into activity
  from public.crm_activity a
  where a.note in (
    'Created in Working On Quote.',
    'Moved Quote Sent to Working On Quote.',
    'quote_sent -> working_on_quote',
    'Moved Working On Quote to Quote Sent.',
    'working_on_quote -> quote_sent'
  ) or a.note ilike '%handwritten thank%';

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', d.id,
    'stage', d.stage,
    'stage_changed_at', d.stage_changed_at,
    'est_ship_date', d.est_ship_date,
    'est_delivery_date', d.est_delivery_date,
    'delivered_on', d.delivered_on
  )), '[]'::jsonb)
    into deals
  from public.crm_deals d;

  if to_regclass('public.crm_vendor_scores') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'vendor_id', s.vendor_id,
      'values_fit', s.values_fit,
      'delivery_speed', s.delivery_speed,
      'communication', s.communication,
      'rated_at', s.rated_at
    ) order by s.rated_at), '[]'::jsonb)
      into scores
    from public.crm_vendor_scores s;
  end if;

  if to_regclass('public.crm_vendor_pos') is not null then
    select jsonb_build_object(
      'po_count', count(*),
      'promised_count', count(p.promised_on),
      'received_count', count(p.received_on),
      'on_time_count', count(*) filter (
        where p.promised_on is not null and p.received_on is not null and p.received_on <= p.promised_on
      )
    )
      into pos
    from public.crm_vendor_pos p;
  end if;

  if to_regclass('public.mkt_gbp_reviews') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'week_of', r.week_of,
      'checked_on', r.checked_on,
      'rating', r.rating,
      'review_count', r.review_count
    ) order by r.checked_on), '[]'::jsonb)
      into reviews
    from public.mkt_gbp_reviews r;
  end if;

  if to_regclass('public.vmi_orders') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'status', o.status, 'ship_date', o.ship_date, 'shipped_at', o.shipped_at
    )), '[]'::jsonb)
      into orders
    from public.vmi_orders o;
  end if;

  if to_regclass('public.vmi_shipments') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'order_id', s.order_id, 'status', s.status, 'ship_date', s.ship_date
    )), '[]'::jsonb)
      into shipments
    from public.vmi_shipments s;
  end if;

  return jsonb_build_object(
    'activity', activity,
    'deals', deals,
    'vendor_scores', scores,
    'vendor_pos', pos,
    'reviews', reviews,
    'vmi_orders', orders,
    'vmi_shipments', shipments
  );
end;
$$;

revoke all on function public.l10_ops_feed() from public, anon;
grant execute on function public.l10_ops_feed() to authenticated;

comment on function public.l10_ops_feed() is
  'Team scorecard sources for quote time, fulfillment, vendor scores, delivery, and Google reviews. No financial fields.';
