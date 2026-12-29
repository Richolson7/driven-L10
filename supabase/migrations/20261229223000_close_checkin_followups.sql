-- Check-in follow-ups close themselves when a later customer touch is logged.
-- The row stays. Nothing is deleted.

create or replace function private.crm_touch_label(p_kind text, p_note text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind = 'email' then 'email'
    when p_kind = 'call' then 'call'
    when p_kind = 'meeting' then 'meeting'
    when p_kind = 'quote' then 'quote sent'
    when p_kind in ('move', 'stage') and p_note ilike '%quote sent%' then 'quote sent'
    else null
  end;
$$;

create or replace function private.close_checkin_followups(p_company_id bigint, p_deal_id bigint, p_kind text, p_note text, p_at timestamptz)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  label text := private.crm_touch_label(p_kind, p_note);
  company bigint := p_company_id;
  closed integer := 0;
  day text;
begin
  if label is null or p_at is null then
    return 0;
  end if;
  if company is null and p_deal_id is not null then
    select d.company_id into company from public.crm_deals d where d.id = p_deal_id;
  end if;
  if company is null then
    return 0;
  end if;
  day := to_char(p_at at time zone 'America/Chicago', 'YYYY-MM-DD');
  update public.crm_tasks t
  set done = true,
      closed_at = now(),
      closed_note = 'Closed automatically: ' || label || ' on ' || day
  from public.crm_automation_rules r
  where t.rule_id = r.id
    and not t.done
    and (r.trigger like 'checkin_%' or r.trigger = 'no_contact')
    and t.created_at < p_at
    and (
      t.company_id = company
      or t.deal_id in (select d.id from public.crm_deals d where d.company_id = company)
    );
  get diagnostics closed = row_count;
  return closed;
end;
$$;

create or replace function private.crm_activity_close_checkins()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.close_checkin_followups(new.company_id, new.deal_id, new.kind, new.note, new.at);
  return new;
end;
$$;

drop trigger if exists crm_activity_close_checkins on public.crm_activity;
create trigger crm_activity_close_checkins
  after insert on public.crm_activity
  for each row execute function private.crm_activity_close_checkins();

revoke all on function private.crm_touch_label(text, text) from public, anon;
revoke all on function private.close_checkin_followups(bigint, bigint, text, text, timestamptz) from public, anon;
revoke all on function private.crm_activity_close_checkins() from public, anon;

-- Retroactive close for check-ins that already have a later qualifying touch.
update public.crm_tasks t
set done = true,
    closed_at = now(),
    closed_note = 'Closed automatically: ' || hit.label || ' on ' || hit.day
from (
  select distinct on (t.id)
    t.id,
    private.crm_touch_label(a.kind, a.note) as label,
    to_char(a.at at time zone 'America/Chicago', 'YYYY-MM-DD') as day
  from public.crm_tasks t
  join public.crm_automation_rules r on r.id = t.rule_id
  join public.crm_activity a
    on a.at > t.created_at
   and private.crm_touch_label(a.kind, a.note) is not null
   and (
     a.company_id = t.company_id
     or a.deal_id = t.deal_id
     or a.deal_id in (select d.id from public.crm_deals d where d.company_id = t.company_id)
   )
  where not t.done
    and (r.trigger like 'checkin_%' or r.trigger = 'no_contact')
  order by t.id, a.at
) hit
where t.id = hit.id;
