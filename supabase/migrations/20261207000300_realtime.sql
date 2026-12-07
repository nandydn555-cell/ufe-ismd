-- ============================================================================
-- ISMD Student Hub — Realtime
--
-- Realtime delivers postgres_changes only for rows the subscriber may SELECT
-- under RLS. Secret side tables (seminar_codes, course_feedback_authors) are
-- never published.
-- ============================================================================

do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array[
    'profiles', 'user_roles', 'organizations', 'clubs', 'club_memberships',
    'announcements', 'announcement_reads', 'bookmarks', 'notifications', 'reminders',
    'opportunities', 'saved_opportunities', 'positions', 'applications',
    'projects', 'project_members', 'milestones', 'project_comments', 'evaluations', 'certificates',
    'posts', 'comments', 'reactions', 'reports', 'team_requests',
    'plants', 'plant_ownership', 'watering_logs', 'portfolio_items',
    'seminars', 'seminar_registrations', 'seminar_feedback', 'topic_suggestions', 'topic_votes',
    'mentors', 'mentor_bookings', 'mentor_goals', 'faculty', 'course_feedback',
    'alumni_stories', 'talent_requests', 'wellbeing_questions', 'counseling_appointments', 'mood_checkins',
    'tickets', 'improvements', 'thesis_topics', 'thesis_requests', 'internship_reports', 'audit_logs'
  ] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
