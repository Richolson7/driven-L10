-- Staff allowlist. Data only. No new tables, columns, or policies.
-- Patrick Kastens no longer works at Driven.
-- Josh and Dan already open the scorecard under these emails. They were
-- not crm_team rows, so the sign-in hook would have refused a new password.

update public.crm_team
set active = false
where lower(email) = 'logistics@drivensol.com'
  and active is distinct from false;

insert into public.crm_team (name, email, team, alert_via, active)
select v.name, v.email, v.team, v.alert_via, true
from (
  values
    ('Josh'::text, 'josh@drivensol.com'::text, 'accounting'::text, 'email'::text),
    ('Dan', 'drdanyoung79@gmail.com', 'accounting', 'email')
) as v(name, email, team, alert_via)
where not exists (
  select 1 from public.crm_team t where lower(t.email) = lower(v.email)
);
