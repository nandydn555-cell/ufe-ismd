-- ============================================================================
-- ISMD Student Hub — row-level security, guards, private views, RPCs
--
-- The browser runs the service layer (src/data/actions/*); the database is the
-- authority. Every table has RLS on. Where a rule cannot be written as a row
-- policy (who may change which column, capacity, cool-downs), a trigger
-- enforces it. A trigger skips its checks when auth.uid() is null: that is the
-- SQL editor, the service role, or the seed — never a browser session.
--
-- Roles: student, teacher, head, admin, org, alumni, counselor.
--   staff  = teacher, head, admin       admin-level = admin, head
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER so policies can look at other tables without
-- recursing into their RLS). All pin search_path.
-- ---------------------------------------------------------------------------
create or replace function public.app_uid() returns text
language sql stable set search_path = '' as $$ select auth.uid()::text $$;

create or replace function public.has_any_role(roles text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid()::text and role = any (roles))
$$;

create or replace function public.has_role(r text) returns boolean
language sql stable security definer set search_path = '' as $$ select public.has_any_role(array[r]) $$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$ select public.has_any_role(array['teacher', 'head', 'admin']) $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$ select public.has_any_role(array['admin', 'head']) $$;

create or replace function public.my_org() returns text
language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = auth.uid()::text
$$;

create or replace function public.is_org_member(o text) returns boolean
language sql stable security definer set search_path = '' as $$
  select o is not null and public.has_role('org') and o = public.my_org()
$$;

create or replace function public.position_org(p text) returns text
language sql stable security definer set search_path = '' as $$ select org_id from public.positions where id = p $$;

create or replace function public.project_org(p text) returns text
language sql stable security definer set search_path = '' as $$ select org_id from public.projects where id = p $$;

create or replace function public.application_org(a_kind text, a_ref text) returns text
language sql stable security definer set search_path = '' as $$
  select case a_kind when 'position' then public.position_org(a_ref) when 'project' then public.project_org(a_ref) end
$$;

create or replace function public.is_project_member(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.project_members where project_id = p and user_id = auth.uid()::text)
$$;

create or replace function public.can_see_project_work(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_project_member(p) or public.is_org_member(public.project_org(p)) or public.is_staff()
$$;

create or replace function public.is_club_lead(c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select c is not null and (
    exists (select 1 from public.clubs where id = c and lead_id = auth.uid()::text)
    or exists (select 1 from public.club_memberships
               where club_id = c and user_id = auth.uid()::text and role = 'lead' and status = 'approved'))
$$;

create or replace function public.post_author(p text) returns text
language sql stable security definer set search_path = '' as $$ select author_id from public.posts where id = p $$;

create or replace function public.plant_owner(p text) returns text
language sql stable security definer set search_path = '' as $$
  select owner_id from public.plants where id = p and status = 'owned'
$$;

create or replace function public.portfolio_is_public(u text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select portfolio_public from public.profiles where id = u), false)
$$;

create or replace function public.in_public_crowd(u text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = u and onboarded and nickname <> '' and status = 'active' and (public_crowd or portfolio_public))
$$;

create or replace function public.attended_seminar(s text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.seminar_registrations
                 where seminar_id = s and user_id = auth.uid()::text and attended_at is not null)
$$;

/** May the signed-in user see this person's private profile fields (email, real name, courses)? */
create or replace function public.profile_full_access(pid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (
    pid = auth.uid()::text
    or public.has_any_role(array['teacher', 'head', 'admin', 'counselor'])
    -- organisations: students who applied to them, and students who opted into the talent pool
    or (public.has_role('org') and (
          exists (select 1 from public.profiles where id = pid and talent_visible)
          or exists (select 1 from public.applications a
                     where (a.applicant_id = pid or pid = any (a.teammates))
                       and public.application_org(a.kind, a.ref_id) = public.my_org())))
    -- mentors: the students who booked them
    or exists (select 1 from public.mentor_bookings b join public.mentors m on m.id = b.mentor_id
               where m.user_id = auth.uid()::text and b.student_id = pid)
    -- team-mates on a micro-project
    or exists (select 1 from public.project_members a join public.project_members b on a.project_id = b.project_id
               where a.user_id = auth.uid()::text and b.user_id = pid))
$$;

-- ---------------------------------------------------------------------------
-- Turn RLS on everywhere
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create policy "profiles: read own or with access" on public.profiles
  for select to authenticated using (public.profile_full_access(id));
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = public.app_uid());
create policy "profiles: update own or admin" on public.profiles
  for update to authenticated using (id = public.app_uid() or public.is_admin())
  with check (id = public.app_uid() or public.is_admin());
create policy "profiles: admin delete" on public.profiles
  for delete to authenticated using (public.is_admin());

create or replace function public.guard_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  -- set by administrators only
  new.id := old.id;
  new.public_id := old.public_id;
  new.org_id := old.org_id;
  new.status := old.status;
  new.is_demo := old.is_demo;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles for each row execute function public.guard_profiles();

-- Everyone reads people through this view. Private fields are blanked unless
-- profile_full_access(); visitors who are not signed in only see onboarded
-- members who chose to appear in the crowd or publish their portfolio.
create view public.profiles_directory with (security_barrier = true) as
select p.id, p.created_at, p.updated_at, p.public_id,
  case when f.ok then p.email else '' end as email,
  case when f.ok then p.full_name else p.nickname end as full_name,
  p.nickname,
  case when f.ok or coalesce((p.share ->> 'year')::boolean, false) then p.year else 0 end as year,
  case when f.ok or coalesce((p.share ->> 'program')::boolean, false) then p.program else '' end as program,
  case when f.ok then p.group_name else '' end as group_name,
  p.character,
  case when f.ok or coalesce((p.share ->> 'interests')::boolean, false) then p.interests else '{}'::text[] end as interests,
  case when f.ok or coalesce((p.share ->> 'skills')::boolean, false) then p.skills else '{}'::text[] end as skills,
  case when f.ok then p.career_goals else '{}'::text[] end as career_goals,
  case when f.ok then p.preferred_opps else '{}'::text[] end as preferred_opps,
  p.clubs,
  case when f.ok then p.notify else '{"inapp": true, "email": false, "telegram": false, "digest": false}'::jsonb end as notify,
  p.public_crowd, p.share, p.portfolio_public, p.talent_visible,
  case when f.ok then p.completed_courses else '{}'::text[] end as completed_courses,
  p.org_id, p.status, p.is_demo,
  case when f.ok then p.last_active_at else p.created_at end as last_active_at,
  p.onboarded
from public.profiles p
cross join lateral (select public.profile_full_access(p.id) as ok) f
where auth.uid() is not null or public.in_public_crowd(p.id);

-- ---------------------------------------------------------------------------
-- user_roles: everyone signed in may see who is staff (to notify them);
-- visitors only see the student role of crowd members. Only admins grant.
-- ---------------------------------------------------------------------------
create policy "user_roles: signed-in read" on public.user_roles for select to authenticated using (true);
create policy "user_roles: visitors see crowd students" on public.user_roles
  for select to anon using (role in ('student', 'alumni') and public.in_public_crowd(user_id));
create policy "user_roles: admin insert" on public.user_roles for insert to authenticated with check (public.is_admin());
create policy "user_roles: admin update" on public.user_roles for update to authenticated using (public.is_admin());
create policy "user_roles: admin delete" on public.user_roles for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- organizations, clubs
-- ---------------------------------------------------------------------------
create policy "organizations: public read" on public.organizations for select to anon, authenticated using (true);
create policy "organizations: admin insert" on public.organizations for insert to authenticated with check (public.is_admin());
create policy "organizations: admin or own org update" on public.organizations
  for update to authenticated using (public.is_admin() or public.is_org_member(id));
create policy "organizations: admin delete" on public.organizations for delete to authenticated using (public.is_admin());

create policy "clubs: public read" on public.clubs for select to anon, authenticated using (true);
create policy "clubs: staff insert" on public.clubs for insert to authenticated with check (public.is_staff());
create policy "clubs: staff or lead update" on public.clubs for update to authenticated using (public.is_staff() or public.is_club_lead(id));
create policy "clubs: staff delete" on public.clubs for delete to authenticated using (public.is_staff());

create policy "club_memberships: public sees approved" on public.club_memberships
  for select to anon using (status = 'approved');
create policy "club_memberships: signed-in read" on public.club_memberships for select to authenticated using (true);
create policy "club_memberships: apply" on public.club_memberships for insert to authenticated
  with check ((user_id = public.app_uid() and status = 'pending' and role = 'member') or public.is_club_lead(club_id) or public.is_staff());
create policy "club_memberships: lead or staff decide" on public.club_memberships
  for update to authenticated using (public.is_club_lead(club_id) or public.is_staff());
create policy "club_memberships: leave or remove" on public.club_memberships
  for delete to authenticated using (user_id = public.app_uid() or public.is_club_lead(club_id) or public.is_staff());

-- ---------------------------------------------------------------------------
-- News & notifications
-- ---------------------------------------------------------------------------
create policy "announcements: published are public" on public.announcements
  for select to anon, authenticated using (status = 'published');
create policy "announcements: authors and staff see drafts" on public.announcements
  for select to authenticated using (author_id = public.app_uid() or public.is_staff());
create policy "announcements: staff or club lead publish" on public.announcements for insert to authenticated
  with check (author_id = public.app_uid() and (public.is_staff() or public.is_club_lead(club_id)));
create policy "announcements: staff or club lead edit" on public.announcements for update to authenticated
  using (public.is_staff() or (club_id is not null and public.is_club_lead(club_id)));
create policy "announcements: staff or club lead delete" on public.announcements for delete to authenticated
  using (public.is_staff() or (club_id is not null and public.is_club_lead(club_id)));

create policy "announcement_reads: own" on public.announcement_reads for all to authenticated
  using (user_id = public.app_uid()) with check (user_id = public.app_uid());
create policy "announcement_reads: staff see reach" on public.announcement_reads for select to authenticated using (public.is_staff());

create policy "bookmarks: own" on public.bookmarks for all to authenticated
  using (user_id = public.app_uid()) with check (user_id = public.app_uid());
create policy "reminders: own" on public.reminders for all to authenticated
  using (user_id = public.app_uid()) with check (user_id = public.app_uid());

-- Any signed-in action may notify someone (an application notifies the
-- organisation, a comment notifies the author); only the recipient reads it.
create policy "notifications: recipient reads" on public.notifications for select to authenticated using (user_id = public.app_uid());
create policy "notifications: signed-in send" on public.notifications for insert to authenticated with check (true);
create policy "notifications: recipient marks read" on public.notifications for update to authenticated using (user_id = public.app_uid());
create policy "notifications: recipient deletes" on public.notifications for delete to authenticated using (user_id = public.app_uid());

create or replace function public.notifications_dedupe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.dedupe_key is not null and exists (
    select 1 from public.notifications where user_id = new.user_id and dedupe_key = new.dedupe_key) then
    return null; -- already told this person; skip silently
  end if;
  return new;
end $$;
create trigger notifications_dedupe before insert on public.notifications for each row execute function public.notifications_dedupe();

-- ---------------------------------------------------------------------------
-- Opportunities
-- ---------------------------------------------------------------------------
create policy "opportunities: approved are public" on public.opportunities
  for select to anon, authenticated using (status = 'approved');
create policy "opportunities: suggester and staff see pending" on public.opportunities
  for select to authenticated using (suggested_by = public.app_uid() or public.is_staff());
create policy "opportunities: staff add, students suggest" on public.opportunities for insert to authenticated
  with check (public.is_staff() or (suggested_by = public.app_uid() and status = 'pending'));
create policy "opportunities: staff edit, students add tips" on public.opportunities for update to authenticated
  using (public.is_staff() or status = 'approved');
create policy "opportunities: staff delete" on public.opportunities for delete to authenticated using (public.is_staff());

create or replace function public.guard_opportunities() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  -- students may only append a tip
  if (to_jsonb(new) - 'tips' - 'updated_at') <> (to_jsonb(old) - 'tips' - 'updated_at')
     or jsonb_array_length(new.tips) < jsonb_array_length(old.tips)
     or old.tips <> (select coalesce(jsonb_agg(x.e order by x.i), '[]'::jsonb)
                     from jsonb_array_elements(new.tips) with ordinality x(e, i)
                     where x.i <= jsonb_array_length(old.tips)) then
    raise exception 'Only staff can edit an opportunity; students can add tips.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger opportunities_guard before update on public.opportunities for each row execute function public.guard_opportunities();

create policy "saved_opportunities: own" on public.saved_opportunities for all to authenticated
  using (user_id = public.app_uid()) with check (user_id = public.app_uid());

-- ---------------------------------------------------------------------------
-- Positions, applications, projects
-- ---------------------------------------------------------------------------
create policy "positions: public read" on public.positions for select to anon, authenticated using (true);
create policy "positions: org or admin insert" on public.positions for insert to authenticated
  with check (public.is_admin() or public.is_org_member(org_id));
create policy "positions: org or admin update" on public.positions for update to authenticated
  using (public.is_admin() or public.is_org_member(org_id)) with check (public.is_admin() or public.is_org_member(org_id));
create policy "positions: org or admin delete" on public.positions for delete to authenticated
  using (public.is_admin() or public.is_org_member(org_id));

create policy "applications: applicant, team, reviewer read" on public.applications for select to authenticated using (
  applicant_id = public.app_uid() or public.app_uid() = any (teammates)
  or public.is_admin() or public.is_org_member(public.application_org(kind, ref_id)));
create policy "applications: students apply" on public.applications for insert to authenticated
  with check (applicant_id = public.app_uid() and status = 'applied' and public.has_role('student'));
create policy "applications: applicant withdraws, reviewer decides" on public.applications for update to authenticated using (
  applicant_id = public.app_uid() or public.is_admin() or public.is_org_member(public.application_org(kind, ref_id)));

create or replace function public.guard_applications() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  active_absd int;
  allowed text[];
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    -- АБСД: at most two organisations at a time
    if new.kind = 'position' and (select kind from public.positions where id = new.ref_id) = 'absd' then
      select count(*) into active_absd from public.applications a join public.positions p on p.id = a.ref_id
      where a.applicant_id = new.applicant_id and a.kind = 'position' and p.kind = 'absd'
        and a.status not in ('withdrawn', 'rejected');
      if active_absd >= 2 then
        raise exception 'АБСД-д нэг оюутан хамгийн ихдээ 2 байгууллагад өргөдөл гаргана.' using errcode = 'P0001';
      end if;
    end if;
    if new.kind = 'position' and not exists (select 1 from public.positions where id = new.ref_id and status = 'open' and deadline > now()) then
      raise exception 'Энэ байрны бүртгэл хаагдсан байна.' using errcode = 'P0001';
    end if;
    if new.kind = 'project' and not exists (select 1 from public.projects where id = new.ref_id and status = 'open' and deadline > now()) then
      raise exception 'Энэ төслийн бүртгэл хаагдсан байна.' using errcode = 'P0001';
    end if;
    return new;
  end if;

  if new.status = old.status then
    if old.applicant_id = auth.uid()::text
       and not (public.is_admin() or public.is_org_member(public.application_org(old.kind, old.ref_id)))
       and (to_jsonb(new) - 'updated_at') <> (to_jsonb(old) - 'updated_at') then
      raise exception 'Өргөдлөө зөвхөн цуцлах боломжтой.' using errcode = '42501';
    end if;
    return new;
  end if;

  -- an applicant can only withdraw, and only before a decision
  if old.applicant_id = auth.uid()::text
     and not (public.is_admin() or public.is_org_member(public.application_org(old.kind, old.ref_id))) then
    if new.status <> 'withdrawn' or old.status not in ('applied', 'under_review', 'interview') then
      raise exception 'Энэ шатанд цуцлах боломжгүй.' using errcode = '42501';
    end if;
    return new;
  end if;

  -- reviewers follow the status flow (same table as src/data/actions/work.ts FLOW)
  allowed := case old.status
    when 'applied' then array['under_review', 'rejected']
    when 'under_review' then array['interview', 'accepted', 'rejected']
    when 'interview' then array['accepted', 'rejected']
    when 'accepted' then array['in_progress', 'rejected']
    when 'in_progress' then array['completed']
    else array[]::text[] end;
  if not (new.status = any (allowed)) then
    raise exception 'Энэ төлөвт шилжүүлэх боломжгүй (% → %).', old.status, new.status using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger applications_guard before insert or update on public.applications
  for each row execute function public.guard_applications();

create policy "projects: public read" on public.projects for select to anon, authenticated using (true);
create policy "projects: org or admin insert" on public.projects for insert to authenticated
  with check (public.is_admin() or public.is_org_member(org_id));
create policy "projects: org or admin update" on public.projects for update to authenticated
  using (public.is_admin() or public.is_org_member(org_id)) with check (public.is_admin() or public.is_org_member(org_id));
create policy "projects: org or admin delete" on public.projects for delete to authenticated
  using (public.is_admin() or public.is_org_member(org_id));

create policy "project_members: signed-in read" on public.project_members for select to authenticated using (true);
create policy "project_members: org or admin manage" on public.project_members for all to authenticated
  using (public.is_admin() or public.is_org_member(public.project_org(project_id)))
  with check (public.is_admin() or public.is_org_member(public.project_org(project_id)));

create policy "milestones: team, org, staff read" on public.milestones for select to authenticated using (public.can_see_project_work(project_id));
create policy "milestones: org or admin create" on public.milestones for insert to authenticated
  with check (public.is_admin() or public.is_org_member(public.project_org(project_id)));
create policy "milestones: team submits, org reviews" on public.milestones for update to authenticated using (
  public.is_project_member(project_id) or public.is_admin() or public.is_org_member(public.project_org(project_id)));
create policy "milestones: org or admin delete" on public.milestones for delete to authenticated
  using (public.is_admin() or public.is_org_member(public.project_org(project_id)));

create or replace function public.guard_milestones() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() or public.is_org_member(public.project_org(old.project_id)) then return new; end if;
  -- team members hand work in; the organisation approves or asks for changes
  if new.status not in ('todo', 'submitted')
     or (to_jsonb(new) - 'status' - 'note' - 'link' - 'file' - 'updated_at')
        <> (to_jsonb(old) - 'status' - 'note' - 'link' - 'file' - 'updated_at') then
    raise exception 'Only the organisation reviews milestones.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger milestones_guard before update on public.milestones for each row execute function public.guard_milestones();

create policy "project_comments: team, org, staff read" on public.project_comments for select to authenticated using (public.can_see_project_work(project_id));
create policy "project_comments: team, org, staff write" on public.project_comments for insert to authenticated
  with check (author_id = public.app_uid() and public.can_see_project_work(project_id));
create policy "project_comments: author deletes" on public.project_comments for delete to authenticated using (author_id = public.app_uid());

create policy "evaluations: team, org, staff read" on public.evaluations for select to authenticated using (public.can_see_project_work(project_id));
create policy "evaluations: org or admin write" on public.evaluations for insert to authenticated
  with check (evaluator_id = public.app_uid() and (public.is_admin() or public.is_org_member(public.project_org(project_id))));

-- Certificates: the holder, staff, the issuing organisation, and — for public
-- portfolios — anyone. Others verify by code through verify_certificate().
create policy "certificates: holder, staff, public portfolio" on public.certificates for select to anon, authenticated using (
  user_id = public.app_uid() or public.is_staff() or public.portfolio_is_public(user_id)
  or (kind = 'project' and public.is_org_member(public.project_org(ref_id)))
  or (kind = 'absd' and public.is_org_member(public.position_org(ref_id))));
create policy "certificates: issued by staff, the organisation, or earned at a seminar" on public.certificates
  for insert to authenticated with check (
    public.is_staff()
    or (kind = 'project' and public.is_org_member(public.project_org(ref_id)))
    or (kind = 'absd' and public.is_org_member(public.position_org(ref_id)))
    or (kind = 'seminar' and user_id = public.app_uid() and public.attended_seminar(ref_id)));
create policy "certificates: admin revoke" on public.certificates for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Community
-- ---------------------------------------------------------------------------
create policy "posts: visible posts are public" on public.posts for select to anon, authenticated using (not hidden);
create policy "posts: author and staff see hidden" on public.posts for select to authenticated
  using (author_id = public.app_uid() or public.is_staff());
create policy "posts: write own" on public.posts for insert to authenticated with check (author_id = public.app_uid());
create policy "posts: author edits, staff moderates" on public.posts for update to authenticated
  using (author_id = public.app_uid() or public.is_staff());
create policy "posts: author or staff delete" on public.posts for delete to authenticated
  using (author_id = public.app_uid() or public.is_staff());

create policy "comments: visible comments are public" on public.comments for select to anon, authenticated using (not hidden);
create policy "comments: author and staff see hidden" on public.comments for select to authenticated
  using (author_id = public.app_uid() or public.is_staff());
create policy "comments: write own" on public.comments for insert to authenticated with check (author_id = public.app_uid());
create policy "comments: author edits, staff moderates" on public.comments for update to authenticated
  using (author_id = public.app_uid() or public.is_staff());
create policy "comments: author, post author or staff delete" on public.comments for delete to authenticated
  using (author_id = public.app_uid() or public.post_author(post_id) = public.app_uid() or public.is_staff());

create or replace function public.guard_hidden() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    new.hidden := old.hidden; -- only moderators hide or restore
  end if;
  return new;
end $$;
create trigger posts_guard before update on public.posts for each row execute function public.guard_hidden();
create trigger comments_guard before update on public.comments for each row execute function public.guard_hidden();

create policy "reactions: public read" on public.reactions for select to anon, authenticated using (true);
create policy "reactions: own" on public.reactions for insert to authenticated with check (user_id = public.app_uid());
create policy "reactions: remove own" on public.reactions for delete to authenticated using (user_id = public.app_uid());

create policy "reports: reporter and staff read" on public.reports for select to authenticated
  using (reporter_id = public.app_uid() or public.is_staff());
create policy "reports: file own" on public.reports for insert to authenticated
  with check (reporter_id = public.app_uid() and status = 'open');
create policy "reports: staff resolve" on public.reports for update to authenticated using (public.is_staff());

create policy "team_requests: requester, post author, staff read" on public.team_requests for select to authenticated
  using (user_id = public.app_uid() or public.post_author(post_id) = public.app_uid() or public.is_staff());
create policy "team_requests: ask to join" on public.team_requests for insert to authenticated
  with check (user_id = public.app_uid() and status = 'pending');
create policy "team_requests: post author decides" on public.team_requests for update to authenticated
  using (public.post_author(post_id) = public.app_uid() or public.is_staff());
create policy "team_requests: requester withdraws" on public.team_requests for delete to authenticated
  using (user_id = public.app_uid());

-- ---------------------------------------------------------------------------
-- Green Friend
-- ---------------------------------------------------------------------------
create policy "plants: public read" on public.plants for select to anon, authenticated using (true);
create policy "plants: admin insert" on public.plants for insert to authenticated with check (public.is_admin());
create policy "plants: adopt, hand over, admin" on public.plants for update to authenticated
  using (public.is_admin() or owner_id = public.app_uid() or status = 'available');
create policy "plants: admin delete" on public.plants for delete to authenticated using (public.is_admin());

create or replace function public.guard_plants() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me text := auth.uid()::text;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if (to_jsonb(new) - 'owner_id' - 'status' - 'updated_at') <> (to_jsonb(old) - 'owner_id' - 'status' - 'updated_at') then
    raise exception 'Only administrators edit plant details.' using errcode = '42501';
  end if;
  -- adopt an available plant for yourself
  if old.status = 'available' and new.status = 'owned' and new.owner_id = me then return new; end if;
  -- the owner hands it to another student, takes it home, or releases it
  if old.owner_id = me and old.status = 'owned' and (
       (new.status = 'owned')
    or (new.status = 'taken_home' and new.owner_id = me)
    or (new.status = 'available' and new.owner_id is null)) then
    return new;
  end if;
  raise exception 'You cannot change this plant.' using errcode = '42501';
end $$;
create trigger plants_guard before update on public.plants for each row execute function public.guard_plants();

create policy "plant_ownership: signed-in read" on public.plant_ownership for select to authenticated using (true);
create policy "plant_ownership: adopt or hand over" on public.plant_ownership for insert to authenticated
  with check (public.is_admin() or user_id = public.app_uid() or public.plant_owner(plant_id) = public.app_uid());
create policy "plant_ownership: close own period" on public.plant_ownership for update to authenticated
  using (public.is_admin() or user_id = public.app_uid());

create policy "watering_logs: public read" on public.watering_logs for select to anon, authenticated using (true);
create policy "watering_logs: owner checks in" on public.watering_logs for insert to authenticated
  with check (user_id = public.app_uid() and public.plant_owner(plant_id) = public.app_uid());

-- same rules as src/data/actions/green.ts: 20 h between check-ins, 3 a day, at most 10 + 2 + 10 points
create or replace function public.guard_watering() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if new.points > 22 then raise exception 'Invalid points.' using errcode = '42501'; end if;
  if exists (select 1 from public.watering_logs where plant_id = new.plant_id and created_at > now() - interval '20 hours') then
    raise exception 'Ургамлыг дөнгөж усалсан байна. Дараа дахин check-in хийнэ үү.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.watering_logs where user_id = new.user_id and created_at::date = now()::date) >= 3 then
    raise exception 'Өдөрт 3-аас дээш оноотой check-in хийх боломжгүй.' using errcode = 'P0001';
  end if;
  new.created_at := now();
  return new;
end $$;
create trigger watering_guard before insert on public.watering_logs for each row execute function public.guard_watering();

-- ---------------------------------------------------------------------------
-- Portfolio
-- ---------------------------------------------------------------------------
create policy "portfolio_items: owner, staff, reviewers, public items" on public.portfolio_items for select to anon, authenticated using (
  user_id = public.app_uid() or public.is_staff()
  or (public.has_role('org') and public.profile_full_access(user_id))
  or (visibility = 'public' and public.portfolio_is_public(user_id)));
create policy "portfolio_items: owner, staff or issuing org add" on public.portfolio_items for insert to authenticated
  with check (user_id = public.app_uid() or public.is_staff() or public.has_role('org'));
create policy "portfolio_items: owner edits, staff verifies" on public.portfolio_items for update to authenticated
  using (user_id = public.app_uid() or public.is_staff());
create policy "portfolio_items: owner deletes" on public.portfolio_items for delete to authenticated using (user_id = public.app_uid());

create or replace function public.guard_portfolio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  if tg_op = 'INSERT' then
    new.verified_by := null;
    new.verified_at := null;
  else
    new.verified_by := old.verified_by; -- only staff verify
    new.verified_at := old.verified_at;
  end if;
  return new;
end $$;
create trigger portfolio_guard before insert or update on public.portfolio_items for each row execute function public.guard_portfolio();

-- ---------------------------------------------------------------------------
-- Seminars
-- ---------------------------------------------------------------------------
create policy "seminars: public read" on public.seminars for select to anon, authenticated using (true);
create policy "seminars: staff or club lead create" on public.seminars for insert to authenticated
  with check (created_by = public.app_uid() and (public.is_staff() or public.is_club_lead(club_id)));
create policy "seminars: staff, creator or club lead edit" on public.seminars for update to authenticated
  using (public.is_staff() or created_by = public.app_uid() or public.is_club_lead(club_id));
create policy "seminars: staff delete" on public.seminars for delete to authenticated using (public.is_staff() or created_by = public.app_uid());

create policy "seminar_codes: hosts read" on public.seminar_codes for select to authenticated using (
  public.is_staff() or exists (select 1 from public.seminars s where s.id = seminar_id and (s.created_by = public.app_uid() or public.is_club_lead(s.club_id))));

-- the client sends the code with the seminar row; keep it out of the table
create or replace function public.stash_seminar_code() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.attendance_code, '') <> '' then
    insert into public.seminar_codes (seminar_id, code) values (new.id, upper(new.attendance_code))
    on conflict (seminar_id) do update set code = excluded.code;
  elsif tg_op = 'INSERT' then
    insert into public.seminar_codes (seminar_id, code)
    values (new.id, 'ISMD' || (1000 + floor(random() * 9000))::int)
    on conflict (seminar_id) do nothing;
  end if;
  new.attendance_code := '';
  return new;
end $$;
create trigger seminars_stash_code before insert or update on public.seminars for each row execute function public.stash_seminar_code();

create view public.seminars_directory with (security_barrier = true) as
select s.id, s.created_at, s.updated_at, s.title, s.description, s.speaker, s.mode, s.starts_at, s.ends_at,
  s.location, s.link, s.capacity, s.recording_url, s.materials,
  case when auth.uid() is not null and (public.is_staff() or s.created_by = auth.uid()::text or public.is_club_lead(s.club_id))
       then coalesce(c.code, '') else '' end as attendance_code,
  s.club_id, s.created_by, s.is_demo
from public.seminars s left join public.seminar_codes c on c.seminar_id = s.id;

create policy "seminar_registrations: own, hosts" on public.seminar_registrations for select to authenticated using (
  user_id = public.app_uid() or public.is_staff()
  or exists (select 1 from public.seminars s where s.id = seminar_id and (s.created_by = public.app_uid() or public.is_club_lead(s.club_id))));
create policy "seminar_registrations: register self" on public.seminar_registrations for insert to authenticated
  with check (user_id = public.app_uid() and attended_at is null);
create policy "seminar_registrations: own or host update" on public.seminar_registrations for update to authenticated using (
  user_id = public.app_uid() or public.is_staff()
  or exists (select 1 from public.seminars s where s.id = seminar_id and (s.created_by = public.app_uid() or public.is_club_lead(s.club_id))));

create or replace function public.seminar_capacity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare cap int; taken int;
begin
  if auth.uid() is null then return new; end if;
  if new.status = 'registered' and (tg_op = 'INSERT' or old.status <> 'registered') then
    select capacity into cap from public.seminars where id = new.seminar_id for update;
    select count(*) into taken from public.seminar_registrations
      where seminar_id = new.seminar_id and status = 'registered' and id <> new.id;
    if taken >= cap then new.status := 'waitlist'; end if;
  end if;
  -- attendance is set by seminar_check_in() or by a host
  if new.attended_at is distinct from (case when tg_op = 'UPDATE' then old.attended_at end)
     and coalesce(current_setting('ismd.checkin', true), '') <> 'on'
     and not (public.is_staff() or exists (select 1 from public.seminars s where s.id = new.seminar_id
                                            and (s.created_by = auth.uid()::text or public.is_club_lead(s.club_id)))) then
    raise exception 'Ирцийг зөвхөн ирцийн кодоор бүртгэнэ.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger seminar_registrations_capacity before insert or update on public.seminar_registrations
  for each row execute function public.seminar_capacity();

-- a cancellation frees a seat for the first person on the waitlist
create or replace function public.seminar_promote_waitlist() returns trigger
language plpgsql security definer set search_path = '' as $$
declare nxt record; title text;
begin
  if old.status = 'registered' and new.status = 'cancelled' then
    select r.id, r.user_id into nxt from public.seminar_registrations r
      where r.seminar_id = new.seminar_id and r.status = 'waitlist' order by r.created_at limit 1 for update skip locked;
    if found then
      update public.seminar_registrations set status = 'registered' where id = nxt.id;
      select s.title into title from public.seminars s where s.id = new.seminar_id;
      insert into public.notifications (user_id, title, body, link, kind)
      values (nxt.user_id, 'Хүлээлгийн жагсаалтаас бүртгэгдлээ', coalesce(title, ''), '/app/seminars', 'seminar');
    end if;
  end if;
  return null;
end $$;
create trigger seminar_registrations_promote after update on public.seminar_registrations
  for each row execute function public.seminar_promote_waitlist();

create or replace function public.seminar_check_in(p_seminar text, p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare s record; reg_id text;
begin
  if auth.uid() is null then raise exception 'Нэвтэрнэ үү.' using errcode = '42501'; end if;
  select se.starts_at, se.ends_at, c.code into s
    from public.seminars se left join public.seminar_codes c on c.seminar_id = se.id where se.id = p_seminar;
  if not found or s.code is null or upper(trim(p_code)) <> upper(s.code) then
    raise exception 'Ирцийн код буруу байна.' using errcode = 'P0001';
  end if;
  if now() < s.starts_at - interval '30 minutes' then
    raise exception 'Ирц семинар эхлэхээс 30 минутын өмнө нээгдэнэ.' using errcode = 'P0001';
  end if;
  if now() > s.ends_at + interval '2 hours' then
    raise exception 'Ирц бүртгэх хугацаа дууссан.' using errcode = 'P0001';
  end if;
  select id into reg_id from public.seminar_registrations
    where seminar_id = p_seminar and user_id = auth.uid()::text and status = 'registered';
  if reg_id is null then raise exception 'Эхлээд семинарт бүртгүүлнэ үү.' using errcode = 'P0001'; end if;
  perform set_config('ismd.checkin', 'on', true);
  update public.seminar_registrations set attended_at = coalesce(attended_at, now()) where id = reg_id;
  perform set_config('ismd.checkin', '', true);
end $$;

create policy "seminar_feedback: own, hosts read" on public.seminar_feedback for select to authenticated using (
  user_id = public.app_uid() or public.is_staff()
  or exists (select 1 from public.seminars s where s.id = seminar_id and s.created_by = public.app_uid()));
create policy "seminar_feedback: attendees write own" on public.seminar_feedback for insert to authenticated
  with check (user_id = public.app_uid() and public.attended_seminar(seminar_id));
create policy "seminar_feedback: edit own" on public.seminar_feedback for update to authenticated using (user_id = public.app_uid());

create policy "topic_suggestions: signed-in read" on public.topic_suggestions for select to authenticated using (true);
create policy "topic_suggestions: suggest" on public.topic_suggestions for insert to authenticated
  with check (user_id = public.app_uid() and status = 'open');
create policy "topic_suggestions: staff schedule" on public.topic_suggestions for update to authenticated using (public.is_staff());
create policy "topic_suggestions: author or staff delete" on public.topic_suggestions for delete to authenticated
  using (user_id = public.app_uid() or public.is_staff());

create policy "topic_votes: signed-in read" on public.topic_votes for select to authenticated using (true);
create policy "topic_votes: vote" on public.topic_votes for insert to authenticated with check (user_id = public.app_uid());
create policy "topic_votes: unvote" on public.topic_votes for delete to authenticated using (user_id = public.app_uid());

-- ---------------------------------------------------------------------------
-- Mentoring
-- ---------------------------------------------------------------------------
create policy "mentors: signed-in read" on public.mentors for select to authenticated using (true);
create policy "mentors: admin add" on public.mentors for insert to authenticated with check (public.is_admin());
create policy "mentors: self or admin edit" on public.mentors for update to authenticated
  using (user_id = public.app_uid() or public.is_admin());
create policy "mentors: admin delete" on public.mentors for delete to authenticated using (public.is_admin());

create policy "mentor_bookings: student and mentor read" on public.mentor_bookings for select to authenticated using (
  student_id = public.app_uid() or public.is_admin()
  or exists (select 1 from public.mentors m where m.id = mentor_id and m.user_id = public.app_uid()));
create policy "mentor_bookings: book" on public.mentor_bookings for insert to authenticated
  with check (student_id = public.app_uid() and status = 'booked');
create policy "mentor_bookings: student or mentor update" on public.mentor_bookings for update to authenticated using (
  student_id = public.app_uid() or exists (select 1 from public.mentors m where m.id = mentor_id and m.user_id = public.app_uid()));

create or replace function public.guard_mentor_booking() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if (select count(*) from public.mentor_bookings
      where student_id = new.student_id and status = 'booked' and slot > now()) >= 2 then
    raise exception 'Нэг дор 2-оос олон кофе чат захиалах боломжгүй.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger mentor_bookings_guard before insert on public.mentor_bookings for each row execute function public.guard_mentor_booking();

-- Other students see that a slot is taken (and anonymous ratings), not who booked it or why.
create view public.mentor_bookings_directory with (security_barrier = true) as
select b.id, b.created_at, b.updated_at, b.mentor_id,
  case when v.ok then b.student_id else '' end as student_id,
  b.slot,
  case when v.ok then b.topic else '' end as topic,
  b.status,
  case when v.ok then b.feedback else '' end as feedback,
  b.rating
from public.mentor_bookings b
cross join lateral (select (b.student_id = auth.uid()::text or public.is_admin()
  or exists (select 1 from public.mentors m where m.id = b.mentor_id and m.user_id = auth.uid()::text)) as ok) v
where auth.uid() is not null and (v.ok or b.status in ('booked', 'done'));

create policy "mentor_goals: student and mentor" on public.mentor_goals for select to authenticated using (
  student_id = public.app_uid() or exists (select 1 from public.mentors m where m.id = mentor_id and m.user_id = public.app_uid()));
create policy "mentor_goals: student writes" on public.mentor_goals for insert to authenticated with check (student_id = public.app_uid());
create policy "mentor_goals: student updates" on public.mentor_goals for update to authenticated using (student_id = public.app_uid());

-- ---------------------------------------------------------------------------
-- Faculty & anonymous course feedback
-- ---------------------------------------------------------------------------
create policy "faculty: public read" on public.faculty for select to anon, authenticated using (true);
create policy "faculty: admin write" on public.faculty for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "course_feedback: approved, own, staff" on public.course_feedback for select to authenticated using (
  status = 'approved' or public.is_staff()
  or exists (select 1 from public.course_feedback_authors a where a.feedback_id = id and a.user_id = public.app_uid()));
-- WITH CHECK runs after BEFORE triggers, which blank user_id; the author and
-- course checks therefore live in stash_feedback_author().
create policy "course_feedback: students who took the course" on public.course_feedback for insert to authenticated
  with check (public.has_role('student') and status in ('pending', 'rejected') and response = '');
create policy "course_feedback: moderators and teachers" on public.course_feedback for update to authenticated using (public.is_staff());

create policy "course_feedback_authors: own" on public.course_feedback_authors for select to authenticated using (user_id = public.app_uid());

create or replace function public.stash_feedback_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    if new.user_id is distinct from auth.uid()::text then
      raise exception 'Feedback is sent as yourself.' using errcode = '42501';
    end if;
    if not exists (select 1 from public.profiles p where p.id = new.user_id and new.course = any (p.completed_courses)) then
      raise exception 'Зөвхөн тухайн хичээлийг судалсан оюутан үнэлгээ өгнө.' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.course_feedback_authors a
               where a.user_id = new.user_id and a.faculty_id = new.faculty_id and a.course = new.course) then
      raise exception 'Та энэ хичээлд үнэлгээ өгсөн байна.' using errcode = 'P0001';
    end if;
  end if;
  if new.user_id is not null then
    insert into public.course_feedback_authors (feedback_id, user_id, faculty_id, course)
    values (new.id, new.user_id, new.faculty_id, new.course);
  end if;
  new.user_id := null;
  return new;
end $$;
create trigger course_feedback_stash_author before insert on public.course_feedback for each row execute function public.stash_feedback_author();

create or replace function public.guard_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  -- teachers reply; moderation (status) is for admin / head
  if (to_jsonb(new) - 'response' - 'updated_at') <> (to_jsonb(old) - 'response' - 'updated_at') then
    raise exception 'Only administrators moderate feedback.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger course_feedback_guard before update on public.course_feedback for each row execute function public.guard_feedback();

create view public.course_feedback_directory with (security_barrier = true) as
select f.id, f.created_at, f.updated_at, f.faculty_id, f.course,
  case when a.user_id = auth.uid()::text then a.user_id else '' end as user_id,
  f.text, f.tags, f.kudos, f.status, f.response
from public.course_feedback f
left join public.course_feedback_authors a on a.feedback_id = f.id
where auth.uid() is not null and (f.status = 'approved' or public.is_staff() or a.user_id = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Career
-- ---------------------------------------------------------------------------
create policy "alumni_stories: consented are public" on public.alumni_stories for select to anon, authenticated using (consent);
create policy "alumni_stories: staff read all" on public.alumni_stories for select to authenticated using (public.is_staff());
create policy "alumni_stories: alumni and staff write" on public.alumni_stories for insert to authenticated
  with check (public.is_staff() or public.has_role('alumni'));
create policy "alumni_stories: staff edit" on public.alumni_stories for update to authenticated using (public.is_staff());

create policy "talent_requests: org, admin, recommended students" on public.talent_requests for select to authenticated using (
  public.is_admin() or public.is_org_member(org_id)
  or recommended @> jsonb_build_array(jsonb_build_object('user_id', public.app_uid())));
create policy "talent_requests: org asks" on public.talent_requests for insert to authenticated
  with check (requester_id = public.app_uid() and public.is_org_member(org_id));
create policy "talent_requests: admin recommends, student consents" on public.talent_requests for update to authenticated using (
  public.is_admin() or public.is_org_member(org_id)
  or recommended @> jsonb_build_array(jsonb_build_object('user_id', public.app_uid())));

create or replace function public.guard_talent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare me text := auth.uid()::text;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  if public.is_org_member(old.org_id) then
    new.recommended := old.recommended; -- the department recommends, not the organisation
    return new;
  end if;
  -- a recommended student may only answer for themselves
  if (to_jsonb(new) - 'recommended' - 'updated_at') <> (to_jsonb(old) - 'recommended' - 'updated_at')
     or jsonb_array_length(new.recommended) <> jsonb_array_length(old.recommended)
     or exists (select 1 from jsonb_array_elements(new.recommended) with ordinality n(e, i)
                join jsonb_array_elements(old.recommended) with ordinality o(e, i) using (i)
                where (n.e ->> 'user_id') <> (o.e ->> 'user_id')
                   or ((n.e ->> 'consent') <> (o.e ->> 'consent') and (o.e ->> 'user_id') <> me)) then
    raise exception 'You can only answer your own recommendation.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger talent_requests_guard before update on public.talent_requests for each row execute function public.guard_talent();

-- ---------------------------------------------------------------------------
-- Wellbeing — privacy first
-- ---------------------------------------------------------------------------
-- Questions carry no user. Counsellors read all; everyone signed in reads the
-- answers a counsellor chose to publish; the asker reads theirs by receipt
-- through wellbeing_by_receipts().
create policy "wellbeing_questions: counsellors" on public.wellbeing_questions for select to authenticated using (public.has_role('counselor'));
create policy "wellbeing_questions: published answers" on public.wellbeing_questions for select to authenticated
  using (publish and status = 'answered');
create policy "wellbeing_questions: ask" on public.wellbeing_questions for insert to authenticated
  with check (status = 'open' and answer = '' and answered_by is null and not publish);
create policy "wellbeing_questions: counsellors answer" on public.wellbeing_questions for update to authenticated using (public.has_role('counselor'));

create or replace function public.wellbeing_by_receipts(p_receipts text[]) returns setof public.wellbeing_questions
language sql stable security definer set search_path = '' as $$
  select * from public.wellbeing_questions
  where auth.uid() is not null and receipt = any (select upper(trim(r)) from unnest(p_receipts[1:20]) r)
$$;

create policy "counseling_appointments: own and counsellors" on public.counseling_appointments for select to authenticated
  using (user_id = public.app_uid() or public.has_role('counselor'));
create policy "counseling_appointments: book own" on public.counseling_appointments for insert to authenticated
  with check (user_id = public.app_uid() and status = 'booked');
create policy "counseling_appointments: own or counsellor update" on public.counseling_appointments for update to authenticated
  using (user_id = public.app_uid() or public.has_role('counselor'));
-- Everyone signed in learns which counselling slots are taken — not by whom.
create view public.counseling_appointments_directory with (security_barrier = true) as
select a.id, a.created_at, a.updated_at,
  case when v.ok then a.user_id else '' end as user_id,
  a.slot,
  case when v.ok then a.mode else 'offline' end as mode,
  case when v.ok then a.note else '' end as note,
  a.status
from public.counseling_appointments a
cross join lateral (select (a.user_id = auth.uid()::text or public.has_role('counselor')) as ok) v
where auth.uid() is not null and (v.ok or a.status = 'booked');

create policy "mood_checkins: own" on public.mood_checkins for all to authenticated
  using (user_id = public.app_uid()) with check (user_id = public.app_uid());

-- Counsellors see moods only for weeks with at least 5 answers, and never whose.
create view public.mood_checkins_directory with (security_barrier = true) as
select m.id, m.created_at, m.updated_at,
  case when m.user_id = auth.uid()::text then m.user_id else '' end as user_id,
  m.week, m.mood
from public.mood_checkins m
where m.user_id = auth.uid()::text
   or (public.has_any_role(array['counselor', 'head', 'admin'])
       and (select count(*) from public.mood_checkins x where x.week = m.week) >= 5);

-- ---------------------------------------------------------------------------
-- Tickets & improvements
-- ---------------------------------------------------------------------------
create policy "tickets: own and staff" on public.tickets for select to authenticated using (user_id = public.app_uid() or public.is_staff());
create policy "tickets: file" on public.tickets for insert to authenticated with check (
  status = 'new' and assignee_id is null and responses = '[]'::jsonb
  and ((anonymous and user_id is null) or (not anonymous and user_id = public.app_uid())));
create policy "tickets: staff handle" on public.tickets for update to authenticated using (public.is_staff());

create or replace function public.tickets_by_receipts(p_receipts text[]) returns setof public.tickets
language sql stable security definer set search_path = '' as $$
  select * from public.tickets
  where auth.uid() is not null and anonymous and receipt = any (select upper(trim(r)) from unnest(p_receipts[1:20]) r)
$$;

create policy "improvements: public read" on public.improvements for select to anon, authenticated using (true);
create policy "improvements: admin write" on public.improvements for insert to authenticated with check (public.is_admin());
create policy "improvements: admin edit" on public.improvements for update to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------------
-- Thesis & internship
-- ---------------------------------------------------------------------------
create policy "thesis_topics: signed-in read" on public.thesis_topics for select to authenticated using (true);
create policy "thesis_topics: staff write" on public.thesis_topics for insert to authenticated with check (public.is_staff());
create policy "thesis_topics: staff edit" on public.thesis_topics for update to authenticated using (public.is_staff());

create policy "thesis_requests: student and staff" on public.thesis_requests for select to authenticated
  using (student_id = public.app_uid() or public.is_staff());
create policy "thesis_requests: student requests" on public.thesis_requests for insert to authenticated
  with check (student_id = public.app_uid() and status = 'pending');
create policy "thesis_requests: student uploads, staff decide" on public.thesis_requests for update to authenticated
  using (student_id = public.app_uid() or public.is_staff());

create or replace function public.guard_thesis() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.is_staff() then return new; end if;
  -- students record stage progress and files; approval and defence dates are staff decisions
  if (to_jsonb(new) - 'stages' - 'updated_at') <> (to_jsonb(old) - 'stages' - 'updated_at') or old.status <> 'approved' then
    raise exception 'Only staff change a thesis request.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger thesis_requests_guard before update on public.thesis_requests for each row execute function public.guard_thesis();

create policy "internship_reports: own and staff" on public.internship_reports for select to authenticated
  using (user_id = public.app_uid() or public.is_staff());
create policy "internship_reports: submit own" on public.internship_reports for insert to authenticated
  with check (user_id = public.app_uid() and status = 'submitted');
create policy "internship_reports: own edit, staff review" on public.internship_reports for update to authenticated
  using ((user_id = public.app_uid() and status = 'submitted') or public.is_staff());

-- ---------------------------------------------------------------------------
-- Audit log: append-only, read by admin / head
-- ---------------------------------------------------------------------------
create policy "audit_logs: admin read" on public.audit_logs for select to authenticated using (public.is_admin());
create policy "audit_logs: append as yourself" on public.audit_logs for insert to authenticated with check (actor_id = public.app_uid());

-- ---------------------------------------------------------------------------
-- Certificate check for employers (public)
-- ---------------------------------------------------------------------------
create or replace function public.verify_certificate(p_code text)
returns table (kind text, title text, issuer text, code text, issued_at timestamptz, holder_name text)
language sql stable security definer set search_path = '' as $$
  select c.kind, c.title, c.issuer, c.code, c.issued_at, nullif(coalesce(nullif(p.full_name, ''), '@' || p.nickname), '@')
  from public.certificates c left join public.profiles p on p.id = c.user_id
  where c.code = upper(trim(p_code))
  limit 1
$$;

-- ---------------------------------------------------------------------------
-- Grants. Supabase grants table privileges to anon/authenticated by default;
-- RLS above decides rows. Views and functions are granted explicitly.
-- ---------------------------------------------------------------------------
grant select on public.profiles_directory, public.seminars_directory to anon, authenticated;
grant select on public.course_feedback_directory, public.mood_checkins_directory,
  public.mentor_bookings_directory, public.counseling_appointments_directory to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- visitors use the crowd and certificate checks
grant execute on function public.verify_certificate(text) to anon;
grant execute on function public.in_public_crowd(text), public.portfolio_is_public(text), public.profile_full_access(text),
  public.app_uid(), public.has_any_role(text[]), public.has_role(text), public.is_staff(), public.is_admin(),
  public.my_org(), public.is_org_member(text), public.position_org(text), public.project_org(text),
  public.is_club_lead(text) to anon;
