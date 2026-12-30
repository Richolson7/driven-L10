-- CRM teammates can send feedback. The Command Center allowlist stays as it is.
-- Reading the feedback list stays owner-only.

drop policy if exists cc_feedback_insert_own on public.cc_feedback;
create policy cc_feedback_insert_own
on public.cc_feedback
for insert
to authenticated
with check (
  (cc_private.is_allowlisted() or private.is_crm_team())
  and user_email = lower(coalesce(auth.jwt() ->> 'email', ''))
  and status = 'new'
  and resolved_at is null
);
