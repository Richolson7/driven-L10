-- Saved delivery routes for signed-in Driven staff.
-- Stops come from CRM companies. Nothing here emails a customer.

create table if not exists public.crm_routes (
  id bigint generated always as identity primary key,
  name text not null,
  route_date date,
  start_label text not null default 'River Falls, WI',
  start_lat double precision not null default 44.8614,
  start_lng double precision not null default -92.6238,
  total_miles numeric,
  total_minutes numeric,
  notes text,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_routes_name_check check (char_length(btrim(name)) > 0)
);

create table if not exists public.crm_route_stops (
  id bigint generated always as identity primary key,
  route_id bigint not null references public.crm_routes (id) on delete cascade,
  position integer not null,
  company_id bigint references public.crm_companies (id),
  company_name text not null,
  address text not null,
  lat double precision,
  lng double precision,
  miles_from_start numeric,
  zone text,
  notes text,
  constraint crm_route_stops_zone_check check (zone is null or zone in ('own_truck', 'carrier')),
  constraint crm_route_stops_position_check check (position > 0)
);

create index if not exists crm_route_stops_route_idx
  on public.crm_route_stops (route_id, position);

alter table public.crm_routes enable row level security;
alter table public.crm_route_stops enable row level security;

revoke all on table public.crm_routes from anon, public;
revoke all on table public.crm_route_stops from anon, public;
grant select, insert, update, delete on table public.crm_routes to authenticated;
grant select, insert, update, delete on table public.crm_route_stops to authenticated;
grant usage, select on sequence public.crm_routes_id_seq to authenticated;
grant usage, select on sequence public.crm_route_stops_id_seq to authenticated;

drop policy if exists crm_routes_staff on public.crm_routes;
create policy crm_routes_staff on public.crm_routes
  for all to authenticated
  using ((select private.is_crm_team()))
  with check ((select private.is_crm_team()));

drop policy if exists crm_route_stops_staff on public.crm_route_stops;
create policy crm_route_stops_staff on public.crm_route_stops
  for all to authenticated
  using ((select private.is_crm_team()))
  with check ((select private.is_crm_team()));
