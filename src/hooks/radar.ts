import { useMemo } from 'react'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { isTargeted } from '@/data/actions/news'

/* Deadline Radar (FR-13…FR-16): every dated thing that concerns the user,
   gathered from announcements, saved opportunities, applications, seminars,
   project milestones, mentoring, counselling and thesis. */

export type RadarKind = 'announcement' | 'opportunity' | 'interview' | 'seminar' | 'milestone' | 'mentor' | 'counseling' | 'defense' | 'position'
export interface RadarItem {
  id: string
  kind: RadarKind
  title: string
  at: string
  link: string
  priority?: 'mandatory' | 'important' | 'info'
  done?: boolean
  /** reminder source key, when the item supports reminders */
  source?: string
}

export function useRadarItems(): RadarItem[] {
  const { userId, profile, isStaff } = useAuth()
  const anns = useTable('announcements')
  const reads = useTable('announcement_reads')
  const opps = useTable('opportunities')
  const saved = useTable('saved_opportunities')
  const apps = useTable('applications')
  const positions = useTable('positions')
  const projects = useTable('projects')
  const members = useTable('project_members')
  const milestones = useTable('milestones')
  const seminars = useTable('seminars')
  const regs = useTable('seminar_registrations')
  const bookings = useTable('mentor_bookings')
  const mentors = useTable('mentors')
  const counsel = useTable('counseling_appointments')
  const thesis = useTable('thesis_requests')
  const topics = useTable('thesis_topics')

  return useMemo(() => {
    if (!userId) return []
    const out: RadarItem[] = []
    const myReads = new Map(reads.filter((r) => r.user_id === userId).map((r) => [r.announcement_id, r]))
    for (const a of anns) {
      if (a.status !== 'published' || !a.deadline) continue
      if (!isStaff && !isTargeted(a, profile)) continue
      out.push({ id: 'a' + a.id, kind: 'announcement', title: a.title, at: a.deadline, link: `/app/news/${a.id}`, priority: a.priority, done: a.priority === 'mandatory' ? !!myReads.get(a.id)?.acknowledged_at : false, source: 'announcement:' + a.id })
    }
    for (const s of saved.filter((x) => x.user_id === userId)) {
      const o = opps.find((x) => x.id === s.opportunity_id)
      if (o?.deadline) out.push({ id: 'o' + o.id, kind: 'opportunity', title: o.title, at: o.deadline, link: '/app/opportunities?saved=1', done: s.checklist.length > 0 && s.checklist.every((c) => c.done), source: 'opportunity:' + o.id })
    }
    for (const ap of apps.filter((x) => (x.applicant_id === userId || x.teammates.includes(userId)) && x.interview_at && x.status === 'interview')) {
      const p = positions.find((x) => x.id === ap.ref_id) || projects.find((x) => x.id === ap.ref_id)
      out.push({ id: 'i' + ap.id, kind: 'interview', title: p?.title || '—', at: ap.interview_at!, link: '/app/absd?tab=mine' })
    }
    // open АБСД / internship positions the student could still apply to
    if (profile && !isStaff) {
      for (const p of positions.filter((x) => x.status === 'open' && (!x.years.length || x.years.includes(profile.year)))) {
        if (!apps.some((a) => a.ref_id === p.id && a.applicant_id === userId)) out.push({ id: 'p' + p.id, kind: 'position', title: p.title, at: p.deadline, link: '/app/absd' })
      }
    }
    for (const r of regs.filter((x) => x.user_id === userId && x.status === 'registered')) {
      const s = seminars.find((x) => x.id === r.seminar_id)
      if (s) out.push({ id: 's' + s.id, kind: 'seminar', title: s.title, at: s.starts_at, link: '/app/seminars', done: !!r.attended_at })
    }
    const myProjects = new Set(members.filter((m) => m.user_id === userId).map((m) => m.project_id))
    for (const m of milestones.filter((x) => myProjects.has(x.project_id))) {
      out.push({ id: 'm' + m.id, kind: 'milestone', title: `${projects.find((p) => p.id === m.project_id)?.title || ''} — ${m.title}`, at: m.due, link: `/app/projects/${m.project_id}`, done: m.status === 'approved' || m.status === 'submitted' })
    }
    for (const b of bookings.filter((x) => x.student_id === userId && x.status === 'booked')) {
      out.push({ id: 'b' + b.id, kind: 'mentor', title: `☕ ${mentors.find((m) => m.id === b.mentor_id)?.name || ''}`, at: b.slot, link: '/app/mentoring' })
    }
    for (const c of counsel.filter((x) => x.user_id === userId && x.status === 'booked')) {
      out.push({ id: 'c' + c.id, kind: 'counseling', title: 'Сэтгэл зүйн зөвлөгөө', at: c.slot, link: '/app/wellbeing' })
    }
    for (const r of thesis.filter((x) => x.student_id === userId && x.defense_at)) {
      out.push({ id: 'd' + r.id, kind: 'defense', title: `Хамгаалалт — ${topics.find((t) => t.id === r.topic_id)?.title || ''}`, at: r.defense_at!, link: '/app/thesis' })
    }
    return out.sort((a, b) => a.at.localeCompare(b.at))
  }, [userId, profile, isStaff, anns, reads, opps, saved, apps, positions, projects, members, milestones, seminars, regs, bookings, mentors, counsel, thesis, topics])
}
