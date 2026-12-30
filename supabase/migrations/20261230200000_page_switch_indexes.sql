-- Speed the filters used when Morning Huddle, CRM, and Vendor Portal open.
-- These indexes do not change row level security or who can read a row.

create index if not exists crm_activity_at_idx
  on public.crm_activity (at);

create index if not exists crm_activity_company_id_idx
  on public.crm_activity (company_id);

create index if not exists crm_contacts_company_id_idx
  on public.crm_contacts (company_id);

create index if not exists crm_tasks_company_id_idx
  on public.crm_tasks (company_id);

create index if not exists crm_tasks_open_due_idx
  on public.crm_tasks (due)
  where done = false;

create index if not exists crm_deals_company_id_idx
  on public.crm_deals (company_id);
