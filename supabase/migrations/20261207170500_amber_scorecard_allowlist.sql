-- Let Amber open the Level 10 scorecard.
-- dashboard_data is locked to public.cc_allowlist. Amber is an active
-- CRM teammate (amber@drivensol.com, accounting) and signs in with Google.
-- She was not on this list, so a successful sign-in still returned no weeks.
-- Member is the same access Dan and Josh already have. This does not make
-- the row public, and it does not change anyone else's role.

insert into public.cc_allowlist (email, display_name, role)
values ('amber@drivensol.com', 'Amber', 'member')
on conflict (email) do nothing;
