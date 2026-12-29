-- Team marketing feed for the L10 hub.
-- Command Center marketing tables stay allowlist-only.
-- This function returns the same ranking, AI, and weekly walk numbers
-- to an active crm_team member. No budget, pay, or financial fields.

create or replace function public.l10_marketing_feed()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller text := lower(coalesce(auth.jwt() ->> 'email', ''));
  google jsonb := '[]'::jsonb;
  engines jsonb := '[]'::jsonb;
  weeks jsonb := '[]'::jsonb;
  ai jsonb := '[]'::jsonb;
begin
  if caller = '' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.crm_team t
    where t.active is true
      and lower(t.email) = caller
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if to_regclass('public.mkt_google_rankings') is not null then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.checked_at), '[]'::jsonb)
      into google
    from public.mkt_google_rankings r;
  end if;

  if to_regclass('public.mkt_ai_engine_visibility') is not null then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.checked_at), '[]'::jsonb)
      into engines
    from public.mkt_ai_engine_visibility r;
  end if;

  if to_regclass('public.mkt_weekly_scorecard') is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
      'week_of', w.week_of,
      'walks_linkedin', w.walks_linkedin,
      'walks_website', w.walks_website,
      'walks_email', w.walks_email,
      'walks_google_ai', w.walks_google_ai,
      'walks_fb_ig', w.walks_fb_ig,
      'walks_marketplace', w.walks_marketplace,
      'posts_linkedin_company', w.posts_linkedin_company,
      'posts_linkedin_profile', w.posts_linkedin_profile,
      'posts_fb_ig', w.posts_fb_ig,
      'posts_gbp', w.posts_gbp,
      'posts_video', w.posts_video,
      'website_sessions', w.website_sessions,
      'gbp_views', w.gbp_views
    ) order by w.week_of), '[]'::jsonb)
      into weeks
    from public.mkt_weekly_scorecard w;
  end if;

  if to_regclass('public.mkt_ai_visibility') is not null then
    select coalesce(jsonb_agg(to_jsonb(r) order by r.checked_on), '[]'::jsonb)
      into ai
    from public.mkt_ai_visibility r;
  end if;

  return jsonb_build_object(
    'google', google,
    'engines', engines,
    'weeks', weeks,
    'ai', ai
  );
end;
$$;

revoke all on function public.l10_marketing_feed() from public, anon;
grant execute on function public.l10_marketing_feed() to authenticated;

comment on function public.l10_marketing_feed() is
  'Team marketing ranks, AI checks, and weekly walk counts. No budget or financial fields. Read only.';
