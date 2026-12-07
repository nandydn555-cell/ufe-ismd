import type { FileRef, Role, Ticket } from '@/types/db'
import { store } from '../store'
import { audit, isAdmin, notify, PermissionError, requireRole, usersWithRole, type Actor } from './core'
import { findProfanity } from '@/lib/moderation'
import { nowIso, shortCode } from '@/lib/utils'
import { days, weekKey } from '@/lib/time'

/* Tickets, wellbeing, faculty feedback, thesis, clubs, talent requests
   and administrator role management. */

/* ---------------- tickets ---------------- */
const SLA_DAYS: Record<Ticket['category'], number> = { suggestion: 7, complaint: 3, admin: 5, academic: 5, document: 3, grade: 5 }

export async function createTicket(actor: Actor, input: Pick<Ticket, 'category' | 'subject' | 'body' | 'form' | 'anonymous'>) {
  requireRole(actor)
  if (!input.subject.trim()) throw new Error('Гарчиг заавал.')
  const receipt = shortCode(6)
  const row = await store.insert('tickets', {
    ...input,
    user_id: input.anonymous ? null : actor.id,
    receipt,
    status: 'new',
    assignee_id: null,
    sla_due: days(SLA_DAYS[input.category]),
    responses: [],
  })
  await notify(await usersWithRole('admin'), { title: 'Шинэ хүсэлт', body: input.subject, link: '/app/tickets', kind: 'ticket', dedupe_key: 'tk:' + row.id })
  return row
}

export async function updateTicket(actor: Actor, id: string, patch: { status?: Ticket['status']; assignee_id?: string | null; response?: string }) {
  requireRole(actor, 'admin', 'head', 'teacher')
  const t = (await store.all('tickets')).find((x) => x.id === id)
  if (!t) return
  const next: Partial<Ticket> = {}
  if (patch.status) next.status = patch.status
  if (patch.assignee_id !== undefined) {
    next.assignee_id = patch.assignee_id
    if (patch.assignee_id && t.status === 'new') next.status = 'assigned'
  }
  if (patch.response?.trim()) next.responses = [...t.responses, { by: actor.id, body: patch.response.trim(), at: nowIso() }]
  await store.update('tickets', id, next)
  if (t.user_id) await notify([t.user_id], { title: 'Таны хүсэлт шинэчлэгдлээ', body: t.subject, link: '/app/tickets', kind: 'ticket', dedupe_key: null })
  await audit(actor, 'ticket.update', 'tickets', id, patch as Record<string, unknown>)
}

export async function addImprovement(actor: Actor, said: string, did: string, ticketId: string | null) {
  requireRole(actor, 'admin', 'head')
  await store.insert('improvements', { said, did, ticket_id: ticketId, done_at: nowIso() })
}

/* ---------------- wellbeing (privacy-first) ---------------- */
export async function askAnonymously(topic: string, text: string) {
  if (text.trim().length < 10) throw new Error('Асуултаа арай дэлгэрэнгүй бичнэ үү.')
  const receipt = shortCode(8)
  await store.insert('wellbeing_questions', { receipt, topic, text: text.trim(), answer: '', answered_by: null, publish: false, status: 'open' })
  await notify(await usersWithRole('counselor'), { title: 'Шинэ нууц асуулт', body: topic, link: '/app/wellbeing', kind: 'system', dedupe_key: 'wq:' + receipt })
  return receipt
}

export async function answerQuestion(actor: Actor, id: string, answer: string, publish: boolean) {
  requireRole(actor, 'counselor')
  await store.update('wellbeing_questions', id, { answer, publish, answered_by: actor.id, status: 'answered' })
}

export async function bookCounseling(actor: Actor, slot: string, mode: 'online' | 'offline', note: string) {
  requireRole(actor)
  const all = await store.all('counseling_appointments')
  if (all.some((a) => a.slot === slot && a.status === 'booked')) throw new Error('Энэ цаг захиалагдсан байна.')
  await store.insert('counseling_appointments', { user_id: actor.id, slot, mode, note, status: 'booked' })
  await notify(await usersWithRole('counselor'), { title: 'Шинэ уулзалтын захиалга', body: 'Дэлгэрэнгүйг зөвлөхийн самбараас харна уу.', link: '/app/wellbeing', kind: 'system', dedupe_key: null })
}

export async function setAppointmentStatus(actor: Actor, id: string, status: 'done' | 'cancelled') {
  const a = (await store.all('counseling_appointments')).find((x) => x.id === id)
  if (!a) return
  if (a.user_id !== actor.id && !actor.roles.includes('counselor')) throw new PermissionError()
  await store.update('counseling_appointments', id, { status })
}

export async function moodCheckin(actor: Actor, mood: 1 | 2 | 3 | 4 | 5) {
  requireRole(actor)
  const wk = weekKey()
  const ex = (await store.all('mood_checkins')).find((m) => m.user_id === actor.id && m.week === wk)
  if (ex) await store.update('mood_checkins', ex.id, { mood })
  else await store.insert('mood_checkins', { user_id: actor.id, week: wk, mood })
}

/* ---------------- faculty feedback ---------------- */
export async function submitCourseFeedback(actor: Actor, facultyId: string, course: string, text: string, tags: string[], kudos: boolean) {
  requireRole(actor, 'student')
  if (!actor.profile?.completed_courses.includes(course)) throw new Error('Зөвхөн тухайн хичээлийг судалсан оюутан үнэлгээ өгнө. Профайлдаа судалсан хичээлээ нэмнэ үү.')
  const ex = (await store.all('course_feedback')).find((f) => f.user_id === actor.id && f.faculty_id === facultyId && f.course === course)
  if (ex) throw new Error('Та энэ хичээлд үнэлгээ өгсөн байна.')
  const flagged = !!findProfanity(text)
  await store.insert('course_feedback', { faculty_id: facultyId, course, user_id: actor.id, text, tags, kudos, status: flagged ? 'rejected' : 'pending', response: '' })
  if (flagged) throw new Error('Зохисгүй үг агуулсан тул нийтлэгдсэнгүй.')
}

export async function moderateFeedback(actor: Actor, id: string, approve: boolean) {
  requireRole(actor, 'admin', 'head')
  await store.update('course_feedback', id, { status: approve ? 'approved' : 'rejected' })
  await audit(actor, 'feedback.' + (approve ? 'approve' : 'reject'), 'course_feedback', id)
}

export async function respondFeedback(actor: Actor, id: string, response: string) {
  requireRole(actor, 'teacher', 'head')
  await store.update('course_feedback', id, { response })
}

/* ---------------- thesis & internship reports ---------------- */
const THESIS_STAGES = ['topic', 'plan', 'review1', 'review2', 'defense']

export async function addThesisTopic(actor: Actor, input: { title: string; description: string; supervisor_id: string }) {
  requireRole(actor, 'teacher', 'head', 'admin')
  if (input.title.trim().length < 6) throw new Error('Сэдвийн нэр хэт богино.')
  await store.insert('thesis_topics', { ...input, title: input.title.trim(), status: 'available', proposed_by: actor.id })
  await audit(actor, 'thesis.topic', 'thesis_topics', input.title)
}
export async function requestThesisTopic(actor: Actor, topicId: string, note: string) {
  requireRole(actor, 'student')
  const reqs = await store.all('thesis_requests')
  if (reqs.some((r) => r.student_id === actor.id && r.status !== 'rejected')) throw new Error('Танд идэвхтэй дипломын хүсэлт байна.')
  await store.insert('thesis_requests', { topic_id: topicId, student_id: actor.id, status: 'pending', note, stages: THESIS_STAGES.map((key) => ({ key, done_at: null, files: [] })), defense_at: null })
  await notify(await usersWithRole('teacher'), { title: 'Дипломын удирдагчийн хүсэлт', body: note || 'Шинэ хүсэлт', link: '/app/thesis', kind: 'system', dedupe_key: null })
}

export async function decideThesis(actor: Actor, reqId: string, approve: boolean) {
  requireRole(actor, 'teacher', 'head')
  const r = await store.update('thesis_requests', reqId, { status: approve ? 'approved' : 'rejected' })
  if (approve) {
    await store.update('thesis_topics', r.topic_id, { status: 'taken' })
    const stages = r.stages.map((s) => (s.key === 'topic' ? { ...s, done_at: nowIso() } : s))
    await store.update('thesis_requests', reqId, { stages })
  }
  await notify([r.student_id], { title: approve ? 'Дипломын удирдагч батлагдлаа' : 'Дипломын хүсэлт татгалзагдлаа', body: '', link: '/app/thesis', kind: 'system', dedupe_key: null })
}

export async function completeThesisStage(actor: Actor, reqId: string, key: string, files: FileRef[]) {
  const r = (await store.all('thesis_requests')).find((x) => x.id === reqId)
  if (!r || r.status !== 'approved' || (r.student_id !== actor.id && !actor.roles.some((x) => x === 'teacher' || x === 'head'))) throw new PermissionError()
  await store.update('thesis_requests', reqId, { stages: r.stages.map((s) => (s.key === key ? { ...s, done_at: nowIso(), files: [...s.files, ...files] } : s)) })
}

export async function scheduleDefense(actor: Actor, reqId: string, at: string) {
  requireRole(actor, 'head', 'admin')
  const r = await store.update('thesis_requests', reqId, { defense_at: at })
  await notify([r.student_id], { title: 'Дипломын хамгаалалтын хуваарь гарлаа', body: '', link: '/app/thesis', kind: 'system', dedupe_key: null })
}

export async function submitInternshipReport(actor: Actor, input: { week: number; org: string; summary: string; hours: number }) {
  requireRole(actor, 'student')
  await store.insert('internship_reports', { ...input, user_id: actor.id, status: 'submitted', feedback: '' })
}

export async function reviewInternshipReport(actor: Actor, id: string, feedback: string) {
  requireRole(actor, 'teacher', 'org', 'admin')
  await store.update('internship_reports', id, { status: 'reviewed', feedback })
}

/* ---------------- clubs ---------------- */
export async function applyToClub(actor: Actor, clubId: string, motivation: string) {
  requireRole(actor)
  const ex = (await store.all('club_memberships')).find((m) => m.club_id === clubId && m.user_id === actor.id && m.status !== 'declined')
  if (ex) throw new Error('Та энэ клубт хүсэлт илгээсэн / гишүүн байна.')
  await store.insert('club_memberships', { club_id: clubId, user_id: actor.id, status: 'pending', role: 'member', motivation })
  const club = (await store.all('clubs')).find((c) => c.id === clubId)
  const to = [club?.lead_id, ...(await usersWithRole('admin'))].filter((x): x is string => !!x)
  await notify(to, { title: 'Клубт элсэх хүсэлт', body: `${club?.name}: @${actor.profile?.nickname}`, link: `/clubs/${club?.slug}`, kind: 'system', dedupe_key: null })
}

export async function decideMembership(actor: Actor, id: string, approve: boolean) {
  const m = (await store.all('club_memberships')).find((x) => x.id === id)
  if (!m) return
  const club = (await store.all('clubs')).find((c) => c.id === m.club_id)
  if (club?.lead_id !== actor.id && !isAdmin(actor)) throw new PermissionError()
  await store.update('club_memberships', id, { status: approve ? 'approved' : 'declined' })
  await notify([m.user_id], { title: approve ? `${club?.name}-д тавтай морил!` : 'Клубын хүсэлт татгалзагдлаа', body: '', link: `/clubs/${club?.slug}`, kind: 'system', dedupe_key: null })
}

export async function leaveClub(actor: Actor, clubId: string) {
  const m = (await store.all('club_memberships')).find((x) => x.club_id === clubId && x.user_id === actor.id && x.status === 'approved')
  if (m) await store.remove('club_memberships', m.id)
}

/* ---------------- talent requests (consent-based) ---------------- */
export async function createTalentRequest(actor: Actor, skills: string[], message: string) {
  requireRole(actor, 'org')
  if (!actor.profile?.org_id) throw new PermissionError()
  await store.insert('talent_requests', { org_id: actor.profile.org_id, requester_id: actor.id, skills, message, status: 'open', recommended: [] })
  await notify(await usersWithRole('admin'), { title: 'Ажил олгогчийн talent хүсэлт', body: skills.join(', '), link: '/app/career?tab=talent', kind: 'system', dedupe_key: null })
}

export async function recommendStudents(actor: Actor, reqId: string, userIds: string[]) {
  requireRole(actor, 'admin', 'head')
  const r = (await store.all('talent_requests')).find((x) => x.id === reqId)
  if (!r) return
  const existing = new Set(r.recommended.map((x) => x.user_id))
  const add = userIds.filter((u) => !existing.has(u)).map((u) => ({ user_id: u, consent: 'pending' as const }))
  await store.update('talent_requests', reqId, { recommended: [...r.recommended, ...add], status: 'matched' })
  await notify(add.map((a) => a.user_id), { title: 'Ажил олгогч таны ур чадварыг сонирхож байна', body: 'Профайлаа хуваалцах эсэхээ шийднэ үү.', link: '/app/career?tab=talent', kind: 'system', dedupe_key: 'tal:' + reqId })
}

export async function respondTalent(actor: Actor, reqId: string, yes: boolean) {
  const r = (await store.all('talent_requests')).find((x) => x.id === reqId)
  if (!r) return
  await store.update('talent_requests', reqId, { recommended: r.recommended.map((x) => (x.user_id === actor.id ? { ...x, consent: yes ? 'yes' : 'no' } : x)) })
  if (yes) await notify([r.requester_id], { title: 'Оюутан профайлаа хуваалцлаа', body: '@' + actor.profile?.nickname, link: '/app/career?tab=talent', kind: 'system', dedupe_key: null })
}

/* ---------------- roles (admin only, audited) ---------------- */
export async function grantRole(actor: Actor, userId: string, role: Role) {
  requireRole(actor, 'admin')
  const rows = await store.all('user_roles')
  if (rows.some((r) => r.user_id === userId && r.role === role)) return
  await store.insert('user_roles', { user_id: userId, role, granted_by: actor.id })
  await audit(actor, 'role.grant', 'user_roles', userId, { role })
}

export async function revokeRole(actor: Actor, userId: string, role: Role) {
  requireRole(actor, 'admin')
  if (userId === actor.id && role === 'admin') throw new Error('Өөрийн админ эрхийг хасах боломжгүй.')
  const rows = (await store.all('user_roles')).filter((r) => r.user_id === userId && r.role === role)
  for (const r of rows) await store.remove('user_roles', r.id)
  await audit(actor, 'role.revoke', 'user_roles', userId, { role })
}
