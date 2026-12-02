-- Team delete checks, and a retention note for team messages.
--
-- Archive columns from crm_archive_columns (applied live as version
-- 20261201201717) are archived_at and archived_by on crm_companies and
-- crm_quotes only. private.guard_archive_change() only lets commission
-- role full set them. crm_deals has no archive columns, so a deal delete
-- stays a confirmed hard delete. This file does not change that trigger.
--
-- crm_deals already allows every signed-in teammate to delete, via
-- policy crm_team_all (FOR ALL TO authenticated USING
-- (SELECT private.is_crm_team()) WITH CHECK (SELECT private.is_crm_team())).
-- That policy is not replaced. The copy above is the backup of it.
--
-- crm_qb_invoices and crm_uninvoiced_flags are readable only by commission
-- role full. The screen used that as a reason to refuse every other
-- teammate. crm_deal_delete_guards lets any active crm_team member learn
-- whether those rows exist (1 or 0) without reading the rows.
--
-- Previous comment on public.crm_team_messages, replaced below:
--   'Notes between teammates. Not email or SMS. crm_messages remains provider status.'

create or replace function public.crm_deal_delete_guards(p_deal_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_deal_id is null then
    raise exception 'A deal id is required';
  end if;
  if coalesce((select private.is_crm_team()), false) is not true then
    raise exception 'Only a signed-in CRM teammate can check a deal for delete';
  end if;
  return jsonb_build_object(
    'invoice_count', case
      when exists (
        select 1 from public.crm_qb_invoices i where i.deal_id = p_deal_id
      ) then 1 else 0 end,
    'flag_count', case
      when exists (
        select 1 from public.crm_uninvoiced_flags f where f.deal_id = p_deal_id
      ) then 1 else 0 end
  );
end;
$$;

revoke all on function public.crm_deal_delete_guards(bigint) from public, anon;
grant execute on function public.crm_deal_delete_guards(bigint) to authenticated;

comment on function public.crm_deal_delete_guards(bigint) is
  'For an active crm_team member, returns invoice_count and flag_count as 1 or 0. Does not return invoice or flag rows. Intentional security definer so teammates who cannot read those tables can still refuse a delete.';

comment on table public.crm_team_messages is
  'Notes between teammates. Not email or SMS. crm_messages remains provider status. Rows are kept. There is no expiry, cap, or cleanup job.';

revoke delete on table public.crm_team_messages from anon, authenticated, public;
