import type { PortfolioItem, Seminar } from '@/types/db'
import { store } from '../store'
import { audit, isStaff, notify, PermissionError, requireRole, usersWithRole, type Actor } from './core'
import { issueCertificate } from './work'
import { rpc } from '../supabase-backend'
import { nowIso } from '@/lib/utils'

/* Portfolio, seminars and mentoring. */

/* ---------------- portfolio ---------------- */
export type PortfolioInput = Pick<PortfolioItem, 'type' | 'title' | 'description' | 'course' | 'semester' | 'links' | 'files' | 'skills' | 'visibility'>

export async function savePortfolioItem(actor: Actor, input: PortfolioInput, id?: string) {
  requireRole(actor)
  if (!input.title.trim()) throw new Error('Гарчиг заавал.')
  for (const l of input.links) if (l && !/^https?:\/\//i.test(l)) throw new Error('Линк https:// -ээр эхэлнэ.')
  if (id) {
    const it = (await store.all('portfolio_items')).find((x) => x.id === id)
    if (!it || it.user_id !== actor.id) throw new PermissionError()
    // editing content clears a teacher verification
    const changed = it.title !== input.title || it.description !== input.description
    return store.update('portfolio_items', id, { ...input, ...(changed && it.source === 'manual' ? { verified_by: null, verified_at: null } : {}) })
  }
  return store.insert('portfolio_items', { ...input, user_id: actor.id, source: 'manual', certificate_id: null, verify_requested: false, verified_by: null, verified_at: null })
}

export async function deletePortfolioItem(actor: Actor, id: string) {
  const it = (await store.all('portfolio_items')).find((x) => x.id === id)
  if (!it || it.user_id !== actor.id) throw new PermissionError()
  if (it.source !== 'manual') throw new Error('Автоматаар үүссэн (гэрчилгээтэй) бичлэгийг устгах боломжгүй — нууцлалаа "хувийн" болгож болно.')
  await store.remove('portfolio_items', id)
}

export async function requestVerification(actor: Actor, id: string) {
  const it = (await store.all('portfolio_items')).find((x) => x.id === id)
  if (!it || it.user_id !== actor.id) throw new PermissionError()
  await store.update('portfolio_items', id, { verify_requested: true })
  await notify(await usersWithRole('teacher'), { title: 'Портфолио баталгаажуулах хүсэлт', body: it.title, link: '/app/verify', kind: 'system', dedupe_key: 'ver:' + id })
}

export async function verifyItem(actor: Actor, id: string, approve: boolean) {
  requireRole(actor, 'teacher', 'head', 'admin')
  const it = await store.update('portfolio_items', id, approve ? { verified_by: actor.id, verified_at: nowIso(), verify_requested: false } : { verify_requested: false })
  await notify([it.user_id], { title: approve ? 'Портфолиог багш баталгаажууллаа ✓' : 'Баталгаажуулах хүсэлт буцаагдлаа', body: it.title, link: '/app/portfolio', kind: 'system', dedupe_key: null })
  await audit(actor, approve ? 'portfolio.verify' : 'portfolio.verify_decline', 'portfolio_items', id)
}

/* ---------------- seminars ---------------- */
export async function saveSeminar(actor: Actor, input: Omit<Seminar, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'is_demo' | 'attendance_code'>, id?: string) {
  requireRole(actor, 'teacher', 'head', 'admin')
  if (id) return store.update('seminars', id, input)
  const row = await store.insert('seminars', { ...input, created_by: actor.id, attendance_code: 'ISMD' + Math.floor(1000 + Math.random() * 9000), is_demo: false })
  await audit(actor, 'seminar.create', 'seminars', row.id)
  return row
}

export async function registerSeminar(actor: Actor, s: Seminar) {
  requireRole(actor)
  const regs = (await store.all('seminar_registrations')).filter((r) => r.seminar_id === s.id && r.status !== 'cancelled')
  if (regs.some((r) => r.user_id === actor.id)) throw new Error('Та бүртгүүлсэн байна.')
  const full = regs.filter((r) => r.status === 'registered').length >= s.capacity
  const existing = (await store.all('seminar_registrations')).find((r) => r.seminar_id === s.id && r.user_id === actor.id)
  if (existing) await store.update('seminar_registrations', existing.id, { status: full ? 'waitlist' : 'registered' })
  else await store.insert('seminar_registrations', { seminar_id: s.id, user_id: actor.id, status: full ? 'waitlist' : 'registered', attended_at: null })
  return full ? 'waitlist' : 'registered'
}

export async function cancelSeminar(actor: Actor, s: Seminar) {
  const all = await store.all('seminar_registrations')
  const mine = all.find((r) => r.seminar_id === s.id && r.user_id === actor.id && r.status !== 'cancelled')
  if (!mine) return
  await store.update('seminar_registrations', mine.id, { status: 'cancelled' })
  // In Supabase mode a database trigger promotes the next person (a student may not edit someone else's registration).
  if (mine.status === 'registered' && store.backend.kind === 'local') {
    const next = all.filter((r) => r.seminar_id === s.id && r.status === 'waitlist').sort((a, b) => a.created_at.localeCompare(b.created_at))[0]
    if (next) {
      await store.update('seminar_registrations', next.id, { status: 'registered' })
      await notify([next.user_id], { title: 'Хүлээлгийн жагсаалтаас бүртгэгдлээ', body: s.title, link: '/app/seminars', kind: 'seminar', dedupe_key: null })
    }
  }
}

/** QR attendance: the code shown on the presenter's screen → attended + certificate + portfolio. */
export async function checkInSeminar(actor: Actor, s: Seminar, code: string) {
  if (store.backend.kind === 'supabase') {
    // Supabase mode never sends the attendance code to students' browsers: the database checks it.
    await rpc('seminar_check_in', { p_seminar: s.id, p_code: code.trim() })
    const mine = (await store.all('seminar_registrations')).find((r) => r.seminar_id === s.id && r.user_id === actor.id && r.status === 'registered')
    if (mine && !mine.attended_at) store.merge('seminar_registrations', [{ ...mine, attended_at: nowIso() }])
    await issueCertificate(actor, actor.id, 'seminar', s.id)
    return
  }
  if (code.trim().toUpperCase() !== s.attendance_code.toUpperCase()) throw new Error('Ирцийн код буруу байна.')
  const now = Date.now()
  const start = new Date(s.starts_at).getTime()
  const end = new Date(s.ends_at).getTime()
  if (now < start - 30 * 60000) throw new Error('Ирц семинар эхлэхээс 30 минутын өмнө нээгдэнэ.')
  if (now > end + 2 * 3600000) throw new Error('Ирц бүртгэх хугацаа дууссан.')
  const all = await store.all('seminar_registrations')
  const mine = all.find((r) => r.seminar_id === s.id && r.user_id === actor.id && r.status === 'registered')
  if (!mine) throw new Error('Эхлээд семинарт бүртгүүлнэ үү.')
  if (mine.attended_at) return
  await store.update('seminar_registrations', mine.id, { attended_at: nowIso() })
  await issueCertificate(actor, actor.id, 'seminar', s.id)
}

/** Staff-side attendance marking (demo convenience for past events). */
export async function markAttendance(actor: Actor, regId: string) {
  if (!isStaff(actor)) throw new PermissionError()
  const r = await store.update('seminar_registrations', regId, { attended_at: nowIso() })
  await issueCertificate(actor, r.user_id, 'seminar', r.seminar_id)
}

export async function seminarFeedback(actor: Actor, seminarId: string, useful: number, comment: string) {
  const ex = (await store.all('seminar_feedback')).find((f) => f.seminar_id === seminarId && f.user_id === actor.id)
  if (ex) await store.update('seminar_feedback', ex.id, { useful, comment })
  else await store.insert('seminar_feedback', { seminar_id: seminarId, user_id: actor.id, useful, comment })
}

export async function suggestTopic(actor: Actor, title: string, description: string) {
  requireRole(actor)
  if (title.trim().length < 4) throw new Error('Сэдвийн нэр хэт богино.')
  await store.insert('topic_suggestions', { title: title.trim(), description, user_id: actor.id, status: 'open' })
}

export async function toggleTopicVote(actor: Actor, topicId: string) {
  requireRole(actor)
  const ex = (await store.all('topic_votes')).find((v) => v.topic_id === topicId && v.user_id === actor.id)
  if (ex) await store.remove('topic_votes', ex.id)
  else await store.insert('topic_votes', { topic_id: topicId, user_id: actor.id })
}

/* ---------------- mentoring ---------------- */
export async function bookMentor(actor: Actor, mentorId: string, slot: string, topic: string) {
  requireRole(actor)
  const bookings = await store.all('mentor_bookings')
  if (bookings.some((b) => b.mentor_id === mentorId && b.slot === slot && b.status === 'booked')) throw new Error('Энэ цаг захиалагдсан байна.')
  if (bookings.filter((b) => b.student_id === actor.id && b.status === 'booked' && new Date(b.slot).getTime() > Date.now()).length >= 2) throw new Error('Нэг дор 2-оос олон кофе чат захиалах боломжгүй.')
  await store.insert('mentor_bookings', { mentor_id: mentorId, student_id: actor.id, slot, topic, status: 'booked', feedback: '', rating: null })
  const m = (await store.all('mentors')).find((x) => x.id === mentorId)
  if (m?.user_id) await notify([m.user_id], { title: 'Шинэ кофе чат захиалга ☕', body: `@${actor.profile?.nickname}: ${topic}`, link: '/app/mentoring', kind: 'mentor', dedupe_key: null })
}

export async function cancelBooking(actor: Actor, id: string) {
  const b = (await store.all('mentor_bookings')).find((x) => x.id === id)
  if (!b || b.student_id !== actor.id) throw new PermissionError()
  await store.update('mentor_bookings', id, { status: 'cancelled' })
}

export async function rateBooking(actor: Actor, id: string, rating: number, feedback: string) {
  const b = (await store.all('mentor_bookings')).find((x) => x.id === id)
  if (!b || b.student_id !== actor.id) throw new PermissionError()
  await store.update('mentor_bookings', id, { status: 'done', rating, feedback })
}

export async function saveGoal(actor: Actor, mentorId: string, month: string, goal: string) {
  const ex = (await store.all('mentor_goals')).find((g) => g.student_id === actor.id && g.mentor_id === mentorId && g.month === month)
  if (ex) await store.update('mentor_goals', ex.id, { goal })
  else await store.insert('mentor_goals', { mentor_id: mentorId, student_id: actor.id, month, goal, checkins: [] })
}

export async function goalCheckin(actor: Actor, goalId: string, note: string, progress: number) {
  const g = (await store.all('mentor_goals')).find((x) => x.id === goalId)
  if (!g || g.student_id !== actor.id) throw new PermissionError()
  await store.update('mentor_goals', goalId, { checkins: [...g.checkins, { at: nowIso(), note, progress }] })
}

export async function saveMentorSlots(actor: Actor, mentorId: string, slots: string[]) {
  const m = (await store.all('mentors')).find((x) => x.id === mentorId)
  if (!m || (m.user_id !== actor.id && !actor.roles.includes('admin'))) throw new PermissionError()
  await store.update('mentors', mentorId, { slots: slots.sort() })
}
