-- ============================================================================
-- ISMD Student Hub — schema
--
-- Ids are text. The client generates UUIDs for new rows; the demo seed uses
-- readable ids such as 'prj-005h'; profiles.id is auth.users.id::text.
-- Every column the app reads exists here with the same name and shape as
-- src/types/db.ts, so the same service layer runs on the demo backend and on
-- Supabase. Row-level security lives in the next migration.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- People, roles, organisations
-- ---------------------------------------------------------------------------
create table public.organizations (
  id               text primary key default gen_random_uuid()::text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  name             text not null,
  industry         text not null default '',
  description      text not null default '',
  website          text not null default '',
  experience_notes text not null default '',
  is_demo          boolean not null default false
);

create table public.profiles (
  id                text primary key,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  public_id         text not null unique default lower(substr(md5(random()::text), 1, 10)),
  email             text not null default '',
  full_name         text not null default '',
  nickname          text not null default '',
  year              int  not null default 1 check (year between 0 and 6),
  program           text not null default '',
  group_name        text not null default '',
  character         jsonb not null default '{}'::jsonb,
  interests         text[] not null default '{}',
  skills            text[] not null default '{}',
  career_goals      text[] not null default '{}',
  preferred_opps    text[] not null default '{}',
  clubs             text[] not null default '{}',
  notify            jsonb not null default '{"inapp": true, "email": true, "telegram": false, "digest": true}'::jsonb,
  public_crowd      boolean not null default false,
  share             jsonb not null default '{"year": true, "program": true, "skills": true, "interests": false}'::jsonb,
  portfolio_public  boolean not null default false,
  talent_visible    boolean not null default false,
  completed_courses text[] not null default '{}',
  org_id            text references public.organizations (id) on delete set null,
  status            text not null default 'active' check (status in ('active', 'graduated')),
  is_demo           boolean not null default false,
  last_active_at    timestamptz not null default now(),
  onboarded         boolean not null default false
);
-- nicknames are the public identity: unique regardless of case
create unique index profiles_nickname_key on public.profiles (lower(nickname)) where nickname <> '';
create index profiles_org_idx on public.profiles (org_id) where org_id is not null;

create table public.user_roles (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  role       text not null check (role in ('student', 'teacher', 'head', 'admin', 'org', 'alumni', 'counselor')),
  granted_by text references public.profiles (id) on delete set null,
  unique (user_id, role)
);

-- ---------------------------------------------------------------------------
-- Clubs (before announcements and seminars, which may belong to a club)
-- ---------------------------------------------------------------------------
create table public.clubs (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  name        text not null,
  slug        text not null unique,
  tagline     text not null default '',
  description text not null default '',
  focus       text[] not null default '{}',
  lead_id     text references public.profiles (id) on delete set null,
  is_demo     boolean not null default false
);

create table public.club_memberships (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  club_id    text not null references public.clubs (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  role       text not null default 'member' check (role in ('member', 'lead')),
  motivation text not null default '',
  unique (club_id, user_id)
);

-- ---------------------------------------------------------------------------
-- News, notifications, deadline radar
-- ---------------------------------------------------------------------------
create table public.announcements (
  id                text primary key default gen_random_uuid()::text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  title             text not null,
  body              text not null default '',
  category          text not null default 'general'
                    check (category in ('general', 'notice', 'course', 'practice', 'absd', 'thesis', 'seminar', 'scholarship', 'club')),
  priority          text not null default 'info' check (priority in ('mandatory', 'important', 'info')),
  audience_years    int[]  not null default '{}',
  audience_programs text[] not null default '{}',
  deadline          timestamptz,
  pinned            boolean not null default false,
  attachments       jsonb not null default '[]'::jsonb,
  author_id         text not null references public.profiles (id),
  status            text not null default 'draft' check (status in ('draft', 'published')),
  published_at      timestamptz,
  club_id           text references public.clubs (id) on delete set null,
  is_demo           boolean not null default false
);
create index announcements_published_idx on public.announcements (status, published_at desc);

create table public.announcement_reads (
  id              text primary key default gen_random_uuid()::text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  announcement_id text not null references public.announcements (id) on delete cascade,
  user_id         text not null references public.profiles (id) on delete cascade,
  read_at         timestamptz not null default now(),
  acknowledged_at timestamptz,
  unique (announcement_id, user_id)
);

create table public.bookmarks (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('announcement', 'post', 'opportunity', 'project')),
  ref_id     text not null,
  unique (user_id, kind, ref_id)
);

create table public.notifications (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  title      text not null,
  body       text not null default '',
  link       text not null default '',
  kind       text not null default 'system'
             check (kind in ('announcement', 'deadline', 'application', 'community', 'plant', 'system', 'project', 'seminar', 'mentor', 'ticket')),
  read       boolean not null default false,
  dedupe_key text
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_dedupe_idx on public.notifications (user_id, dedupe_key) where dedupe_key is not null;

create table public.reminders (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  user_id     text not null references public.profiles (id) on delete cascade,
  source      text not null,
  offsets_min int[] not null default '{}',
  muted       boolean not null default false,
  unique (user_id, source)
);

-- ---------------------------------------------------------------------------
-- Opportunities, АБСД / internship positions, applications, micro-projects
-- ---------------------------------------------------------------------------
create table public.opportunities (
  id           text primary key default gen_random_uuid()::text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  title        text not null,
  type         text not null
               check (type in ('scholarship', 'exchange', 'international', 'competition', 'hackathon', 'internship', 'training', 'career')),
  provider     text not null default '',
  country      text not null default '',
  funding      text not null default 'none' check (funding in ('full', 'partial', 'none')),
  deadline     timestamptz,
  years        int[]  not null default '{}',
  programs     text[] not null default '{}',
  skills       text[] not null default '{}',
  interests    text[] not null default '{}',
  min_gpa      numeric(3, 2),
  language     text not null default '',
  description  text not null default '',
  link         text not null default '',
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  suggested_by text references public.profiles (id) on delete set null,
  tips         jsonb not null default '[]'::jsonb,
  is_demo      boolean not null default false
);

create table public.saved_opportunities (
  id             text primary key default gen_random_uuid()::text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  user_id        text not null references public.profiles (id) on delete cascade,
  opportunity_id text not null references public.opportunities (id) on delete cascade,
  checklist      jsonb not null default '[]'::jsonb,
  remind_days    int not null default 3,
  unique (user_id, opportunity_id)
);

create table public.positions (
  id             text primary key default gen_random_uuid()::text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  org_id         text not null references public.organizations (id) on delete cascade,
  kind           text not null check (kind in ('absd', 'internship')),
  title          text not null,
  description    text not null default '',
  skills         text[] not null default '{}',
  years          int[]  not null default '{}',
  programs       text[] not null default '{}',
  deadline       timestamptz not null,
  seats          int not null default 1 check (seats > 0),
  interview_info text not null default '',
  status         text not null default 'open' check (status in ('open', 'closed')),
  is_demo        boolean not null default false
);

-- ref_id points at positions.id or projects.id depending on kind
create table public.applications (
  id                 text primary key default gen_random_uuid()::text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  kind               text not null check (kind in ('position', 'project')),
  ref_id             text not null,
  applicant_id       text not null references public.profiles (id) on delete cascade,
  teammates          text[] not null default '{}',
  team_name          text not null default '',
  message            text not null default '',
  cv                 jsonb,
  portfolio_item_ids text[] not null default '{}',
  status             text not null default 'applied'
                     check (status in ('applied', 'under_review', 'interview', 'accepted', 'rejected', 'in_progress', 'completed', 'withdrawn')),
  history            jsonb not null default '[]'::jsonb,
  interview_at       timestamptz,
  feedback           text not null default ''
);
create index applications_ref_idx on public.applications (kind, ref_id);
create index applications_applicant_idx on public.applications (applicant_id);

create table public.projects (
  id                      text primary key default gen_random_uuid()::text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  org_id                  text not null references public.organizations (id) on delete cascade,
  title                   text not null,
  brief                   text not null default '',
  problem                 text not null default '',
  skills                  text[] not null default '{}',
  deliverables            text[] not null default '{}',
  duration_weeks          int not null default 4 check (duration_weeks between 1 and 26),
  deadline                timestamptz not null,
  team_size               int not null default 3 check (team_size between 1 and 12),
  status                  text not null default 'open' check (status in ('open', 'in_progress', 'completed')),
  selected_application_id text references public.applications (id) on delete set null,
  completed_at            timestamptz,
  is_demo                 boolean not null default false
);

create table public.project_members (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id text not null references public.projects (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  role       text not null default 'member' check (role in ('lead', 'member')),
  unique (project_id, user_id)
);

create table public.milestones (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id text not null references public.projects (id) on delete cascade,
  title      text not null,
  due        timestamptz not null,
  status     text not null default 'todo' check (status in ('todo', 'submitted', 'approved', 'changes')),
  note       text not null default '',
  link       text not null default '',
  file       jsonb,
  feedback   text not null default ''
);

create table public.project_comments (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  project_id text not null references public.projects (id) on delete cascade,
  author_id  text not null references public.profiles (id) on delete cascade,
  body       text not null
);

create table public.evaluations (
  id           text primary key default gen_random_uuid()::text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  project_id   text not null references public.projects (id) on delete cascade,
  evaluator_id text not null references public.profiles (id),
  scores       jsonb not null,
  comment      text not null default ''
);

create table public.certificates (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  kind       text not null check (kind in ('project', 'seminar', 'absd')),
  title      text not null,
  issuer     text not null,
  code       text not null unique,
  ref_id     text not null,
  issued_at  timestamptz not null default now(),
  unique (user_id, ref_id)
);

-- ---------------------------------------------------------------------------
-- Community
-- ---------------------------------------------------------------------------
create table public.posts (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  author_id   text not null references public.profiles (id) on delete cascade,
  category    text not null default 'general'
              check (category in ('general', 'ask', 'coding', 'team', 'showcase', 'career', 'internship', 'whitehats', 'fun', 'life')),
  title       text not null,
  body        text not null default '',
  code        text not null default '',
  code_lang   text not null default '',
  tags        text[] not null default '{}',
  attachments jsonb not null default '[]'::jsonb,
  team_skills text[] not null default '{}',
  team_size   int not null default 0,
  team_open   boolean not null default false,
  hidden      boolean not null default false,
  edited_at   timestamptz,
  is_demo     boolean not null default false
);
create index posts_feed_idx on public.posts (created_at desc) where not hidden;

create table public.comments (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  post_id    text not null references public.posts (id) on delete cascade,
  parent_id  text references public.comments (id) on delete cascade,
  author_id  text not null references public.profiles (id) on delete cascade,
  body       text not null,
  hidden     boolean not null default false
);
create index comments_post_idx on public.comments (post_id);

create table public.reactions (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  user_id     text not null references public.profiles (id) on delete cascade,
  target_kind text not null check (target_kind in ('post', 'comment')),
  target_id   text not null,
  unique (user_id, target_kind, target_id)
);

create table public.reports (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  reporter_id text not null references public.profiles (id) on delete cascade,
  target_kind text not null check (target_kind in ('post', 'comment', 'course_feedback')),
  target_id   text not null,
  reason      text not null default '',
  status      text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by text references public.profiles (id) on delete set null
);

create table public.team_requests (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  post_id    text not null references public.posts (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  message    text not null default '',
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined'))
);

-- ---------------------------------------------------------------------------
-- Green Friend (plants)
-- ---------------------------------------------------------------------------
create table public.plants (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  code       text not null unique,
  name       text not null,
  species    text not null default '',
  location   text not null default '',
  variant    int not null default 0,
  status     text not null default 'available' check (status in ('available', 'owned', 'taken_home')),
  owner_id   text references public.profiles (id) on delete set null,
  planted_at timestamptz not null default now(),
  is_demo    boolean not null default false,
  check (status = 'available' or owner_id is not null)
);
-- one student, one plant
create unique index plants_one_per_owner on public.plants (owner_id) where status = 'owned';

create table public.plant_ownership (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  plant_id   text not null references public.plants (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  from_at    timestamptz not null default now(),
  to_at      timestamptz,
  how        text not null check (how in ('chosen', 'assigned', 'transferred', 'inherited', 'taken_home'))
);

create table public.watering_logs (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  plant_id   text not null references public.plants (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  points     int not null default 10 check (points between 0 and 100),
  via        text not null check (via in ('qr', 'button'))
);
create index watering_logs_plant_idx on public.watering_logs (plant_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Portfolio
-- ---------------------------------------------------------------------------
create table public.portfolio_items (
  id               text primary key default gen_random_uuid()::text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  user_id          text not null references public.profiles (id) on delete cascade,
  type             text not null
                   check (type in ('assignment', 'course_project', 'github', 'certificate', 'micro_project', 'seminar', 'achievement', 'absd')),
  title            text not null,
  description      text not null default '',
  course           text not null default '',
  semester         text not null default '',
  links            text[] not null default '{}',
  files            jsonb not null default '[]'::jsonb,
  skills           text[] not null default '{}',
  visibility       text not null default 'private' check (visibility in ('private', 'public')),
  source           text not null default 'manual' check (source in ('manual', 'project', 'seminar', 'absd')),
  certificate_id   text references public.certificates (id) on delete set null,
  verify_requested boolean not null default false,
  verified_by      text references public.profiles (id) on delete set null,
  verified_at      timestamptz
);
create index portfolio_items_user_idx on public.portfolio_items (user_id);

-- ---------------------------------------------------------------------------
-- Seminars
-- ---------------------------------------------------------------------------
create table public.seminars (
  id              text primary key default gen_random_uuid()::text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  title           text not null,
  description     text not null default '',
  speaker         text not null default '',
  mode            text not null default 'offline' check (mode in ('online', 'offline', 'hybrid')),
  starts_at       timestamptz not null,
  ends_at         timestamptz not null,
  location        text not null default '',
  link            text not null default '',
  capacity        int not null default 40 check (capacity > 0),
  recording_url   text not null default '',
  materials       jsonb not null default '[]'::jsonb,
  -- always '' in this table: a trigger moves the code into seminar_codes (staff-only)
  attendance_code text not null default '',
  club_id         text references public.clubs (id) on delete set null,
  created_by      text not null references public.profiles (id),
  is_demo         boolean not null default false,
  check (ends_at > starts_at)
);

-- Attendance codes live apart from seminars so they never reach students through
-- a SELECT or a Realtime payload. seminar_check_in() compares against this table.
create table public.seminar_codes (
  seminar_id text primary key references public.seminars (id) on delete cascade deferrable initially deferred,
  code       text not null
);

create table public.seminar_registrations (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  seminar_id  text not null references public.seminars (id) on delete cascade,
  user_id     text not null references public.profiles (id) on delete cascade,
  status      text not null default 'registered' check (status in ('registered', 'waitlist', 'cancelled')),
  attended_at timestamptz,
  unique (seminar_id, user_id)
);

create table public.seminar_feedback (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  seminar_id text not null references public.seminars (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  useful     int not null check (useful between 1 and 5),
  comment    text not null default '',
  unique (seminar_id, user_id)
);

create table public.topic_suggestions (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  title       text not null,
  description text not null default '',
  user_id     text not null references public.profiles (id) on delete cascade,
  status      text not null default 'open' check (status in ('open', 'scheduled'))
);

create table public.topic_votes (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  topic_id   text not null references public.topic_suggestions (id) on delete cascade,
  user_id    text not null references public.profiles (id) on delete cascade,
  unique (topic_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Mentoring & coffee chats
-- ---------------------------------------------------------------------------
create table public.mentors (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text references public.profiles (id) on delete set null,
  name       text not null,
  kind       text not null check (kind in ('alumni', 'professional', 'senior')),
  headline   text not null default '',
  company    text not null default '',
  expertise  text[] not null default '{}',
  bio        text not null default '',
  formats    text[] not null default '{}',
  slots      timestamptz[] not null default '{}',
  is_demo    boolean not null default false
);

create table public.mentor_bookings (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  mentor_id  text not null references public.mentors (id) on delete cascade,
  student_id text not null references public.profiles (id) on delete cascade,
  slot       timestamptz not null,
  topic      text not null default '',
  status     text not null default 'booked' check (status in ('booked', 'done', 'cancelled')),
  feedback   text not null default '',
  rating     int check (rating between 1 and 5)
);
-- a slot can be booked once
create unique index mentor_bookings_slot_key on public.mentor_bookings (mentor_id, slot) where status = 'booked';

create table public.mentor_goals (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  mentor_id  text not null references public.mentors (id) on delete cascade,
  student_id text not null references public.profiles (id) on delete cascade,
  month      text not null check (month ~ '^\d{4}-\d{2}$'),
  goal       text not null default '',
  checkins   jsonb not null default '[]'::jsonb,
  unique (mentor_id, student_id, month)
);

-- ---------------------------------------------------------------------------
-- Faculty & course feedback
-- ---------------------------------------------------------------------------
create table public.faculty (
  id             text primary key default gen_random_uuid()::text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  name           text not null,
  title          text not null default '',
  background     text not null default '',
  specialization text[] not null default '{}',
  courses        text[] not null default '{}',
  email          text not null default '',
  office         text not null default '',
  methods        text not null default '',
  tags           jsonb not null default '{"practical": 50, "project": false, "group": false, "workload": "medium", "grading": "mixed"}'::jsonb,
  is_sample      boolean not null default false
);

-- Anonymous to the teacher. The client sends user_id with the insert; a trigger
-- (RLS migration) moves it into course_feedback_authors, which only the author
-- can read, and stores NULL here. Moderators and the teacher therefore never
-- receive the author, not even through Realtime.
create table public.course_feedback (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  faculty_id text not null references public.faculty (id) on delete cascade,
  course     text not null,
  user_id    text,
  text       text not null,
  tags       text[] not null default '{}',
  kudos      boolean not null default false,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  response   text not null default ''
);

create table public.course_feedback_authors (
  feedback_id text primary key references public.course_feedback (id) on delete cascade deferrable initially deferred,
  user_id     text not null references public.profiles (id) on delete cascade,
  faculty_id  text not null,
  course      text not null,
  -- one feedback per student per course
  unique (user_id, faculty_id, course)
);

-- ---------------------------------------------------------------------------
-- Career & alumni
-- ---------------------------------------------------------------------------
create table public.alumni_stories (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name       text not null,
  grad_year  int not null,
  role       text not null default '',
  company    text not null default '',
  industry   text not null default '',
  story      text not null default '',
  consent    boolean not null default false,
  is_demo    boolean not null default false
);

create table public.talent_requests (
  id           text primary key default gen_random_uuid()::text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  org_id       text not null references public.organizations (id) on delete cascade,
  requester_id text not null references public.profiles (id),
  skills       text[] not null default '{}',
  message      text not null default '',
  status       text not null default 'open' check (status in ('open', 'matched', 'closed')),
  recommended  jsonb not null default '[]'::jsonb
);

-- ---------------------------------------------------------------------------
-- Wellbeing (privacy first)
-- ---------------------------------------------------------------------------
-- Anonymous: no user column at all. The student keeps the receipt code.
create table public.wellbeing_questions (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  receipt     text not null unique,
  topic       text not null default '',
  text        text not null,
  answer      text not null default '',
  answered_by text references public.profiles (id) on delete set null,
  publish     boolean not null default false,
  status      text not null default 'open' check (status in ('open', 'answered'))
);

create table public.counseling_appointments (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  slot       timestamptz not null,
  mode       text not null default 'offline' check (mode in ('online', 'offline')),
  note       text not null default '',
  status     text not null default 'booked' check (status in ('booked', 'done', 'cancelled'))
);
create unique index counseling_slot_key on public.counseling_appointments (slot) where status = 'booked';

create table public.mood_checkins (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  week       text not null check (week ~ '^\d{4}-W\d{2}$'),
  mood       int not null check (mood between 1 and 5),
  unique (user_id, week)
);

-- ---------------------------------------------------------------------------
-- Requests & feedback ("You said — we did")
-- ---------------------------------------------------------------------------
create table public.tickets (
  id          text primary key default gen_random_uuid()::text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  user_id     text references public.profiles (id) on delete set null,
  anonymous   boolean not null default false,
  receipt     text not null unique,
  category    text not null check (category in ('suggestion', 'complaint', 'admin', 'academic', 'document', 'grade')),
  subject     text not null,
  body        text not null default '',
  form        jsonb not null default '{}'::jsonb,
  status      text not null default 'new' check (status in ('new', 'under_review', 'assigned', 'resolved', 'closed')),
  assignee_id text references public.profiles (id) on delete set null,
  sla_due     timestamptz not null,
  responses   jsonb not null default '[]'::jsonb,
  check (not anonymous or user_id is null)
);

create table public.improvements (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  said       text not null,
  did        text not null,
  ticket_id  text references public.tickets (id) on delete set null,
  done_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Thesis & internship
-- ---------------------------------------------------------------------------
create table public.thesis_topics (
  id            text primary key default gen_random_uuid()::text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  title         text not null,
  description   text not null default '',
  supervisor_id text not null references public.faculty (id),
  status        text not null default 'available' check (status in ('available', 'taken')),
  proposed_by   text references public.profiles (id) on delete set null
);

create table public.thesis_requests (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  topic_id   text not null references public.thesis_topics (id) on delete cascade,
  student_id text not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note       text not null default '',
  stages     jsonb not null default '[]'::jsonb,
  defense_at timestamptz
);

create table public.internship_reports (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id    text not null references public.profiles (id) on delete cascade,
  week       int not null check (week between 1 and 52),
  org        text not null default '',
  summary    text not null default '',
  hours      numeric(5, 1) not null default 0 check (hours >= 0),
  status     text not null default 'submitted' check (status in ('submitted', 'reviewed')),
  feedback   text not null default ''
);

-- ---------------------------------------------------------------------------
-- Audit log (append-only; see RLS)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id         text primary key default gen_random_uuid()::text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  actor_id   text not null,
  action     text not null,
  entity     text not null default '',
  entity_id  text not null default '',
  meta       jsonb not null default '{}'::jsonb
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at on every table that has one
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'updated_at' and tb.table_type = 'BASE TABLE'
  loop
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- New sign-ups get a profile and the student role. Other roles are granted by
-- an administrator (Admin → Users & roles). The seed sets ismd.seeding = 'on'
-- so it can write its own profiles for the demo accounts.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if coalesce(current_setting('ismd.seeding', true), '') = 'on' then
    return new;
  end if;
  insert into public.profiles (id, email, full_name, year, program)
  values (
    new.id::text,
    coalesce(new.email, ''),
    left(coalesce(meta ->> 'full_name', ''), 120),
    case when (meta ->> 'year') ~ '^[0-6]$' then (meta ->> 'year')::int else 1 end,
    left(coalesce(meta ->> 'program', ''), 120)
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id::text, 'student')
  on conflict (user_id, role) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
