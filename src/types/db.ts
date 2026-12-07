import type { CharacterConfig } from '@/components/character/types'

/* ------------------------------------------------------------------ */
/* Shared enums                                                        */
/* ------------------------------------------------------------------ */
export type Role = 'student' | 'teacher' | 'head' | 'admin' | 'org' | 'alumni' | 'counselor'
export const STAFF_ROLES: Role[] = ['teacher', 'head', 'admin']

export type Priority = 'mandatory' | 'important' | 'info'
export type AnnouncementCategory =
  | 'general' | 'notice' | 'course' | 'practice' | 'absd' | 'thesis' | 'seminar' | 'scholarship' | 'club'

export type OppType =
  | 'scholarship' | 'exchange' | 'international' | 'competition' | 'hackathon' | 'internship' | 'training' | 'career'
export type Funding = 'full' | 'partial' | 'none'

export type AppStatus =
  | 'applied' | 'under_review' | 'interview' | 'accepted' | 'rejected' | 'in_progress' | 'completed' | 'withdrawn'

export type CommunityCategory =
  | 'general' | 'ask' | 'coding' | 'team' | 'showcase' | 'career' | 'internship' | 'whitehats' | 'fun' | 'life'

export type TicketStatus = 'new' | 'under_review' | 'assigned' | 'resolved' | 'closed'

/* ------------------------------------------------------------------ */
/* Rows                                                                */
/* ------------------------------------------------------------------ */
export interface Base {
  id: string
  created_at: string
  updated_at?: string
}

export interface FileRef {
  id: string
  name: string
  size: number
  type: string
}

/** Local demo auth only — in Supabase mode, auth.users holds this. */
export interface AuthUser extends Base {
  email: string
  password_hash: string
  salt: string
}

export interface Profile extends Base {
  /** random id shown publicly instead of the auth id */
  public_id: string
  email: string
  full_name: string
  nickname: string
  year: number
  program: string
  group_name: string
  character: CharacterConfig
  interests: string[]
  skills: string[]
  career_goals: string[]
  preferred_opps: OppType[]
  clubs: string[]
  notify: { inapp: boolean; email: boolean; telegram: boolean; digest: boolean }
  public_crowd: boolean
  share: { year: boolean; program: boolean; skills: boolean; interests: boolean }
  portfolio_public: boolean
  talent_visible: boolean
  completed_courses: string[]
  org_id: string | null
  status: 'active' | 'graduated'
  is_demo: boolean
  last_active_at: string
  onboarded: boolean
}

export interface UserRole extends Base {
  user_id: string
  role: Role
  granted_by: string | null
}

export interface Organization extends Base {
  name: string
  industry: string
  description: string
  website: string
  experience_notes: string
  is_demo: boolean
}

export interface Announcement extends Base {
  title: string
  body: string
  category: AnnouncementCategory
  priority: Priority
  audience_years: number[]
  audience_programs: string[]
  deadline: string | null
  pinned: boolean
  attachments: FileRef[]
  author_id: string
  status: 'draft' | 'published'
  published_at: string | null
  club_id: string | null
  is_demo: boolean
}

export interface AnnouncementRead extends Base {
  announcement_id: string
  user_id: string
  read_at: string
  acknowledged_at: string | null
}

export interface Bookmark extends Base {
  user_id: string
  kind: 'announcement' | 'post' | 'opportunity' | 'project'
  ref_id: string
}

export interface Notification extends Base {
  user_id: string
  title: string
  body: string
  link: string
  kind: 'announcement' | 'deadline' | 'application' | 'community' | 'plant' | 'system' | 'project' | 'seminar' | 'mentor' | 'ticket'
  read: boolean
  dedupe_key: string | null
}

/** Personal reminder settings for a Deadline Radar item. */
export interface Reminder extends Base {
  user_id: string
  source: string // e.g. "announcement:<id>"
  offsets_min: number[] // minutes before deadline
  muted: boolean
}

export interface Opportunity extends Base {
  title: string
  type: OppType
  provider: string
  country: string
  funding: Funding
  deadline: string | null
  years: number[]
  programs: string[]
  skills: string[]
  interests: string[]
  min_gpa: number | null
  language: string
  description: string
  link: string
  status: 'pending' | 'approved' | 'rejected'
  suggested_by: string | null
  tips: { author: string; text: string }[]
  is_demo: boolean
}

export interface SavedOpportunity extends Base {
  user_id: string
  opportunity_id: string
  checklist: { label: string; done: boolean }[]
  remind_days: number
}

/** АБСД and internship positions offered by organizations. */
export interface Position extends Base {
  org_id: string
  kind: 'absd' | 'internship'
  title: string
  description: string
  skills: string[]
  years: number[]
  programs: string[]
  deadline: string
  seats: number
  interview_info: string
  status: 'open' | 'closed'
  is_demo: boolean
}

export interface StatusEvent {
  status: AppStatus
  at: string
  by: string
  note: string
}

export interface Application extends Base {
  kind: 'position' | 'project'
  ref_id: string
  applicant_id: string
  teammates: string[] // profile ids
  team_name: string
  message: string
  cv: FileRef | null
  portfolio_item_ids: string[]
  status: AppStatus
  history: StatusEvent[]
  interview_at: string | null
  feedback: string
}

export interface Project extends Base {
  org_id: string
  title: string
  brief: string
  problem: string
  skills: string[]
  deliverables: string[]
  duration_weeks: number
  deadline: string
  team_size: number
  status: 'open' | 'in_progress' | 'completed'
  selected_application_id: string | null
  completed_at: string | null
  is_demo: boolean
}

export interface ProjectMember extends Base {
  project_id: string
  user_id: string
  role: 'lead' | 'member'
}

export interface Milestone extends Base {
  project_id: string
  title: string
  due: string
  status: 'todo' | 'submitted' | 'approved' | 'changes'
  note: string
  link: string
  file: FileRef | null
  feedback: string
}

export interface ProjectComment extends Base {
  project_id: string
  author_id: string
  body: string
}

export interface Evaluation extends Base {
  project_id: string
  evaluator_id: string
  scores: { quality: number; communication: number; timeliness: number; impact: number }
  comment: string
}

export interface Certificate extends Base {
  user_id: string
  kind: 'project' | 'seminar' | 'absd'
  title: string
  issuer: string
  code: string
  ref_id: string
  issued_at: string
}

export interface Post extends Base {
  author_id: string
  category: CommunityCategory
  title: string
  body: string
  code: string
  code_lang: string
  tags: string[]
  attachments: FileRef[]
  team_skills: string[]
  team_size: number
  team_open: boolean
  hidden: boolean
  edited_at: string | null
  is_demo: boolean
}

export interface Comment extends Base {
  post_id: string
  parent_id: string | null
  author_id: string
  body: string
  hidden: boolean
}

export interface Reaction extends Base {
  user_id: string
  target_kind: 'post' | 'comment'
  target_id: string
}

export interface Report extends Base {
  reporter_id: string
  target_kind: 'post' | 'comment' | 'course_feedback'
  target_id: string
  reason: string
  status: 'open' | 'resolved' | 'dismissed'
  resolved_by: string | null
}

export interface TeamRequest extends Base {
  post_id: string
  user_id: string
  message: string
  status: 'pending' | 'accepted' | 'declined'
}

export interface Plant extends Base {
  code: string
  name: string
  species: string
  location: string
  variant: number
  status: 'available' | 'owned' | 'taken_home'
  owner_id: string | null
  planted_at: string
  is_demo: boolean
}

export interface PlantOwnership extends Base {
  plant_id: string
  user_id: string
  from_at: string
  to_at: string | null
  how: 'chosen' | 'assigned' | 'transferred' | 'inherited' | 'taken_home'
}

export interface WateringLog extends Base {
  plant_id: string
  user_id: string
  points: number
  via: 'qr' | 'button'
}

export interface PortfolioItem extends Base {
  user_id: string
  type: 'assignment' | 'course_project' | 'github' | 'certificate' | 'micro_project' | 'seminar' | 'achievement' | 'absd'
  title: string
  description: string
  course: string
  semester: string
  links: string[]
  files: FileRef[]
  skills: string[]
  visibility: 'private' | 'public'
  source: 'manual' | 'project' | 'seminar' | 'absd'
  certificate_id: string | null
  verify_requested: boolean
  verified_by: string | null
  verified_at: string | null
}

export interface Seminar extends Base {
  title: string
  description: string
  speaker: string
  mode: 'online' | 'offline' | 'hybrid'
  starts_at: string
  ends_at: string
  location: string
  link: string
  capacity: number
  recording_url: string
  materials: { name: string; url: string }[]
  attendance_code: string
  club_id: string | null
  created_by: string
  is_demo: boolean
}

export interface SeminarRegistration extends Base {
  seminar_id: string
  user_id: string
  status: 'registered' | 'waitlist' | 'cancelled'
  attended_at: string | null
}

export interface SeminarFeedback extends Base {
  seminar_id: string
  user_id: string
  useful: number
  comment: string
}

export interface TopicSuggestion extends Base {
  title: string
  description: string
  user_id: string
  status: 'open' | 'scheduled'
}

export interface TopicVote extends Base {
  topic_id: string
  user_id: string
}

export interface Mentor extends Base {
  user_id: string | null
  name: string
  kind: 'alumni' | 'professional' | 'senior'
  headline: string
  company: string
  expertise: string[]
  bio: string
  formats: ('online' | 'offline')[]
  slots: string[] // ISO starts (15 min)
  is_demo: boolean
}

export interface MentorBooking extends Base {
  mentor_id: string
  student_id: string
  slot: string
  topic: string
  status: 'booked' | 'done' | 'cancelled'
  feedback: string
  rating: number | null
}

export interface MentorGoal extends Base {
  mentor_id: string
  student_id: string
  month: string // YYYY-MM
  goal: string
  checkins: { at: string; note: string; progress: number }[]
}

export interface Faculty extends Base {
  name: string
  title: string
  background: string
  specialization: string[]
  courses: string[]
  email: string
  office: string
  methods: string
  tags: {
    practical: number // 0-100 practical vs theoretical
    project: boolean
    group: boolean
    workload: 'low' | 'medium' | 'high'
    grading: 'exam' | 'project' | 'mixed'
  }
  is_sample: boolean
}

export interface CourseFeedback extends Base {
  faculty_id: string
  course: string
  /** kept to enforce one-per-student and eligibility; never shown */
  user_id: string
  text: string
  tags: string[]
  kudos: boolean
  status: 'pending' | 'approved' | 'rejected'
  response: string
}

export interface AlumniStory extends Base {
  name: string
  grad_year: number
  role: string
  company: string
  industry: string
  story: string
  consent: boolean
  is_demo: boolean
}

export interface TalentRequest extends Base {
  org_id: string
  requester_id: string
  skills: string[]
  message: string
  status: 'open' | 'matched' | 'closed'
  recommended: { user_id: string; consent: 'pending' | 'yes' | 'no' }[]
}

/** Anonymous: no user id stored. The student keeps the receipt code. */
export interface WellbeingQuestion extends Base {
  receipt: string
  topic: string
  text: string
  answer: string
  answered_by: string | null
  publish: boolean
  status: 'open' | 'answered'
}

export interface CounselingAppointment extends Base {
  user_id: string
  slot: string
  mode: 'online' | 'offline'
  note: string
  status: 'booked' | 'done' | 'cancelled'
}

export interface MoodCheckin extends Base {
  user_id: string
  week: string // YYYY-Www
  mood: 1 | 2 | 3 | 4 | 5
}

export interface Ticket extends Base {
  user_id: string | null
  anonymous: boolean
  receipt: string
  category: 'suggestion' | 'complaint' | 'admin' | 'academic' | 'document' | 'grade'
  subject: string
  body: string
  form: Record<string, string>
  status: TicketStatus
  assignee_id: string | null
  sla_due: string
  responses: { by: string; body: string; at: string }[]
}

export interface Improvement extends Base {
  said: string
  did: string
  ticket_id: string | null
  done_at: string
}

export interface ThesisTopic extends Base {
  title: string
  description: string
  supervisor_id: string // faculty id
  status: 'available' | 'taken'
  proposed_by: string | null
}

export interface ThesisRequest extends Base {
  topic_id: string
  student_id: string
  status: 'pending' | 'approved' | 'rejected'
  note: string
  stages: { key: string; done_at: string | null; files: FileRef[] }[]
  defense_at: string | null
}

export interface InternshipReport extends Base {
  user_id: string
  week: number
  org: string
  summary: string
  hours: number
  status: 'submitted' | 'reviewed'
  feedback: string
}

export interface Club extends Base {
  name: string
  slug: string
  tagline: string
  description: string
  focus: string[]
  lead_id: string | null
  is_demo: boolean
}

export interface ClubMembership extends Base {
  club_id: string
  user_id: string
  status: 'pending' | 'approved' | 'declined'
  role: 'member' | 'lead'
  motivation: string
}

export interface AuditLog extends Base {
  actor_id: string
  action: string
  entity: string
  entity_id: string
  meta: Record<string, unknown>
}

export interface Tables {
  auth_users: AuthUser
  profiles: Profile
  user_roles: UserRole
  organizations: Organization
  announcements: Announcement
  announcement_reads: AnnouncementRead
  bookmarks: Bookmark
  notifications: Notification
  reminders: Reminder
  opportunities: Opportunity
  saved_opportunities: SavedOpportunity
  positions: Position
  applications: Application
  projects: Project
  project_members: ProjectMember
  milestones: Milestone
  project_comments: ProjectComment
  evaluations: Evaluation
  certificates: Certificate
  posts: Post
  comments: Comment
  reactions: Reaction
  reports: Report
  team_requests: TeamRequest
  plants: Plant
  plant_ownership: PlantOwnership
  watering_logs: WateringLog
  portfolio_items: PortfolioItem
  seminars: Seminar
  seminar_registrations: SeminarRegistration
  seminar_feedback: SeminarFeedback
  topic_suggestions: TopicSuggestion
  topic_votes: TopicVote
  mentors: Mentor
  mentor_bookings: MentorBooking
  mentor_goals: MentorGoal
  faculty: Faculty
  course_feedback: CourseFeedback
  alumni_stories: AlumniStory
  talent_requests: TalentRequest
  wellbeing_questions: WellbeingQuestion
  counseling_appointments: CounselingAppointment
  mood_checkins: MoodCheckin
  tickets: Ticket
  improvements: Improvement
  thesis_topics: ThesisTopic
  thesis_requests: ThesisRequest
  internship_reports: InternshipReport
  clubs: Club
  club_memberships: ClubMembership
  audit_logs: AuditLog
}

export type TableName = keyof Tables
export type Row<T extends TableName> = Tables[T]
export type NewRow<T extends TableName> = Omit<Tables[T], 'id' | 'created_at' | 'updated_at'> & {
  id?: string
  created_at?: string
}
