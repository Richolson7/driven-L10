-- Public packaging tools: insert-only leads and a private drawing bucket.
-- Anon can insert. Anon cannot read submissions, files, or CRM rows.
-- A private trigger copies each lead into the CRM as a prospect, contact,
-- activity note, and (for quote or drawing) a Working On Quote deal.

create table if not exists public.website_tool_leads (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  intent text not null,
  tool text not null,
  name text,
  company text,
  email text not null,
  phone text,
  notes text,
  tool_inputs jsonb not null default '{}'::jsonb,
  company_id bigint,
  deal_id bigint,
  constraint website_tool_leads_intent_chk check (intent in ('save', 'pdf', 'quote')),
  constraint website_tool_leads_tool_chk check (tool in ('calculator', 'box-size', 'pallet-builder', 'hub')),
  constraint website_tool_leads_email_chk check (
    char_length(email) between 5 and 160
    and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  constraint website_tool_leads_name_chk check (name is null or char_length(name) between 1 and 120),
  constraint website_tool_leads_company_chk check (company is null or char_length(company) between 1 and 160),
  constraint website_tool_leads_phone_chk check (phone is null or char_length(phone) between 7 and 40),
  constraint website_tool_leads_notes_chk check (notes is null or char_length(notes) <= 2000),
  constraint website_tool_leads_inputs_chk check (pg_column_size(tool_inputs) <= 16000)
);

create table if not exists public.website_drawing_submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null,
  company text,
  email text not null,
  phone text,
  notes text,
  file_name text not null,
  file_path text not null,
  file_size integer not null,
  mime_type text,
  company_id bigint,
  deal_id bigint,
  constraint website_drawing_email_chk check (
    char_length(email) between 5 and 160
    and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  constraint website_drawing_name_chk check (char_length(name) between 1 and 120),
  constraint website_drawing_company_chk check (company is null or char_length(company) between 1 and 160),
  constraint website_drawing_phone_chk check (phone is null or char_length(phone) between 7 and 40),
  constraint website_drawing_notes_chk check (notes is null or char_length(notes) <= 2000),
  constraint website_drawing_file_name_chk check (char_length(file_name) between 1 and 180),
  constraint website_drawing_file_path_chk check (
    file_path ~ '^incoming/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,120}$'
  ),
  constraint website_drawing_file_size_chk check (file_size > 0 and file_size <= 26214400)
);

create index if not exists website_tool_leads_email_created_idx
  on public.website_tool_leads (lower(email), created_at desc);
create index if not exists website_tool_leads_company_id_idx
  on public.website_tool_leads (company_id);
create index if not exists website_drawing_submissions_email_created_idx
  on public.website_drawing_submissions (lower(email), created_at desc);
create index if not exists website_drawing_submissions_company_id_idx
  on public.website_drawing_submissions (company_id);
create index if not exists crm_contacts_email_lower_idx
  on public.crm_contacts (lower(email));

comment on table public.website_tool_leads is
  'Public packaging-tool leads. Anon insert only. Staff read. Trigger copies each row into the CRM.';
comment on table public.website_drawing_submissions is
  'Public drawing uploads. Anon insert only. Files live in private bucket website-drawings.';

alter table public.website_tool_leads enable row level security;
alter table public.website_drawing_submissions enable row level security;

revoke all on table public.website_tool_leads from public, anon, authenticated;
revoke all on table public.website_drawing_submissions from public, anon, authenticated;
grant insert on table public.website_tool_leads to anon, authenticated;
grant insert on table public.website_drawing_submissions to anon, authenticated;
grant select on table public.website_tool_leads to authenticated;
grant select on table public.website_drawing_submissions to authenticated;
grant all on table public.website_tool_leads to service_role;
grant all on table public.website_drawing_submissions to service_role;

drop policy if exists website_tool_leads_anon_insert on public.website_tool_leads;
create policy website_tool_leads_anon_insert
  on public.website_tool_leads
  for insert
  to anon, authenticated
  with check (
    intent in ('save', 'pdf', 'quote')
    and tool in ('calculator', 'box-size', 'pallet-builder', 'hub')
    and company_id is null
    and deal_id is null
  );

drop policy if exists website_tool_leads_team_select on public.website_tool_leads;
create policy website_tool_leads_team_select
  on public.website_tool_leads
  for select
  to authenticated
  using ((select private.is_crm_team()));

drop policy if exists website_drawing_anon_insert on public.website_drawing_submissions;
create policy website_drawing_anon_insert
  on public.website_drawing_submissions
  for insert
  to anon, authenticated
  with check (
    company_id is null
    and deal_id is null
  );

drop policy if exists website_drawing_team_select on public.website_drawing_submissions;
create policy website_drawing_team_select
  on public.website_drawing_submissions
  for select
  to authenticated
  using ((select private.is_crm_team()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'website-drawings',
  'website-drawings',
  false,
  26214400,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'application/dxf',
    'image/vnd.dxf',
    'application/x-dxf',
    'application/acad',
    'application/x-acad',
    'application/dwg',
    'image/vnd.dwg',
    'application/x-dwg',
    'application/step',
    'application/stp',
    'model/step',
    'application/octet-stream'
  ]::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "website drawings anon insert" on storage.objects;
create policy "website drawings anon insert"
on storage.objects
for insert
to anon, authenticated
with check (
  bucket_id = 'website-drawings'
  and (storage.foldername(name))[1] = 'incoming'
  and name ~ '^incoming/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9._-]{1,120}$'
);

drop policy if exists "website drawings team read" on storage.objects;
create policy "website drawings team read"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'website-drawings'
  and (select private.is_crm_team())
);

create or replace function private.website_lead_rate_ok(p_email text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  select
    (select count(*) from public.website_tool_leads where lower(email) = lower(p_email) and created_at > now() - interval '1 hour')
    + (select count(*) from public.website_drawing_submissions where lower(email) = lower(p_email) and created_at > now() - interval '1 hour')
  into n;
  return n <= 12;
end;
$$;

revoke all on function private.website_lead_rate_ok(text) from public, anon, authenticated;

create or replace function private.website_attach_crm_lead(
  p_name text,
  p_company text,
  p_email text,
  p_phone text,
  p_notes text,
  p_source_detail text,
  p_activity text,
  p_open_deal boolean,
  p_deal_description text
)
returns table (company_id bigint, deal_id bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company_id bigint;
  v_contact_id bigint;
  v_deal_id bigint;
  v_company_name text;
  v_contact_name text;
begin
  v_contact_name := nullif(btrim(coalesce(p_name, '')), '');
  v_company_name := nullif(btrim(coalesce(p_company, '')), '');
  if v_company_name is null then
    v_company_name := coalesce(v_contact_name, split_part(p_email, '@', 1), 'Website lead');
  end if;
  if v_contact_name is null then
    v_contact_name := v_company_name;
  end if;

  select c.company_id, c.id
    into v_company_id, v_contact_id
  from public.crm_contacts c
  join public.crm_companies co on co.id = c.company_id
  where c.email is not null
    and lower(c.email) = lower(p_email)
    and co.kind is distinct from 'vendor'
    and co.archived_at is null
  order by c.id
  limit 1;

  if v_company_id is null then
    insert into public.crm_companies (
      name, kind, list, notes, custom, lead_source, lead_source_detail, lead_source_set_at, lead_source_set_by
    ) values (
      v_company_name,
      'prospect',
      'potential',
      'Website packaging tools lead.',
      jsonb_build_object('phone', p_phone),
      'website',
      p_source_detail,
      now(),
      'website'
    )
    returning id into v_company_id;

    insert into public.crm_contacts (company_id, name, email, phone, role)
    values (v_company_id, v_contact_name, lower(p_email), nullif(btrim(coalesce(p_phone, '')), ''), 'Website')
    returning id into v_contact_id;
  else
    if v_contact_id is not null and p_phone is not null and btrim(p_phone) <> '' then
      update public.crm_contacts
      set phone = coalesce(nullif(phone, ''), btrim(p_phone))
      where id = v_contact_id;
    end if;
    update public.crm_companies
    set last_contact_at = current_date,
        lead_source = coalesce(lead_source, 'website'),
        lead_source_detail = coalesce(lead_source_detail, p_source_detail),
        lead_source_set_at = coalesce(lead_source_set_at, now()),
        lead_source_set_by = coalesce(lead_source_set_by, 'website')
    where id = v_company_id;
  end if;

  insert into public.crm_activity (company_id, kind, note, by_user, source)
  values (v_company_id, 'note', p_activity, 'website', 'website');

  if p_open_deal then
    insert into public.crm_deals (
      company_id, description, stage, notes, lead_source, lead_source_detail, custom
    ) values (
      v_company_id,
      left(coalesce(nullif(btrim(p_deal_description), ''), 'Website quote request'), 240),
      'working_on_quote',
      p_notes,
      'website',
      p_source_detail,
      jsonb_build_object('_status', 'open', '_order_lines', '[]'::jsonb, '_quote', null, '_website', true)
    )
    returning id into v_deal_id;
  end if;

  company_id := v_company_id;
  deal_id := v_deal_id;
  return next;
end;
$$;

revoke all on function private.website_attach_crm_lead(text, text, text, text, text, text, text, boolean, text)
  from public, anon, authenticated;

create or replace function private.website_tool_leads_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  attached record;
  detail text;
  note text;
begin
  if not private.website_lead_rate_ok(new.email) then
    raise exception 'Too many submissions from this email. Try again later.';
  end if;

  detail := 'website tools / ' || new.tool || ' / ' || new.intent;
  note := 'Website tool lead (' || new.intent || ', ' || new.tool || '). '
    || 'Name: ' || coalesce(new.name, '—')
    || '. Company: ' || coalesce(new.company, '—')
    || '. Email: ' || new.email
    || '. Phone: ' || coalesce(new.phone, '—')
    || '. Notes: ' || coalesce(new.notes, '—')
    || '. Inputs: ' || left(new.tool_inputs::text, 3500);

  select * into attached
  from private.website_attach_crm_lead(
    new.name,
    new.company,
    new.email,
    new.phone,
    new.notes,
    detail,
    note,
    new.intent = 'quote',
    'Website quote: ' || new.tool
  );

  update public.website_tool_leads
  set company_id = attached.company_id,
      deal_id = attached.deal_id
  where id = new.id;

  return new;
end;
$$;

create or replace function private.website_drawing_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  attached record;
  note text;
begin
  if not private.website_lead_rate_ok(new.email) then
    raise exception 'Too many submissions from this email. Try again later.';
  end if;

  note := 'Website drawing upload. '
    || 'Name: ' || new.name
    || '. Company: ' || coalesce(new.company, '—')
    || '. Email: ' || new.email
    || '. Phone: ' || coalesce(new.phone, '—')
    || '. File: ' || new.file_name
    || ' (' || new.file_size::text || ' bytes) at website-drawings/' || new.file_path
    || '. Notes: ' || coalesce(new.notes, '—');

  select * into attached
  from private.website_attach_crm_lead(
    new.name,
    new.company,
    new.email,
    new.phone,
    new.notes,
    'website drawing upload',
    note,
    true,
    'Website drawing: ' || new.file_name
  );

  update public.website_drawing_submissions
  set company_id = attached.company_id,
      deal_id = attached.deal_id
  where id = new.id;

  return new;
end;
$$;

revoke all on function private.website_tool_leads_after_insert() from public, anon, authenticated;
revoke all on function private.website_drawing_after_insert() from public, anon, authenticated;

drop trigger if exists website_tool_leads_after_insert on public.website_tool_leads;
create trigger website_tool_leads_after_insert
after insert on public.website_tool_leads
for each row execute function private.website_tool_leads_after_insert();

drop trigger if exists website_drawing_after_insert on public.website_drawing_submissions;
create trigger website_drawing_after_insert
after insert on public.website_drawing_submissions
for each row execute function private.website_drawing_after_insert();
