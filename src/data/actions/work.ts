import type { Application, AppStatus, Opportunity, Position, Project } from '@/types/db'
import { store } from '../store'
import { audit, isAdmin, notify, PermissionError, requireRole, usersWithRole, type Actor } from './core'
import { nowIso, shortCode } from '@/lib/utils'
import { days } from '@/lib/time'

/* Opportunities, АБСД / internship applications and real-world
   micro-projects — including the end-to-end flow
   apply → select → milestones → evaluate → certificate → portfolio. */

/* ---------------- opportunities ---------------- */
export async function toggleSaveOpportunity(userId: string, o: Opportunity) {
  const all = await store.all('saved_opportunities')
  const ex = all.find((x) => x.user_id === userId && x.opportunity_id === o.id)
  if (ex) {
    await store.remove('saved_opportunities', ex.id)
    return false
  }
  await store.insert('saved_opportunities', {
    user_id: userId,
    opportunity_id: o.id,
    remind_days: 3,
    checklist: [
      { label: 'Шаардлагыг уншиж танилцах', done: false },
      { label: 'CV / портфолио шинэчлэх', done: false },
      { label: 'Motivation letter бичих', done: false },
      { label: 'Өргөдөл илгээх', done: false },
    ],
  })
  return true
}

export async function suggestOpportunity(actor: Actor, input: Omit<Opportunity, 'id' | 'created_at' | 'updated_at' | 'status' | 'suggested_by' | 'tips' | 'is_demo'>) {
  requireRole(actor)
  const staff = isAdmin(actor)
  const row = await store.insert('opportunities', { ...input, status: staff ? 'approved' : 'pending', suggested_by: actor.id, tips: [], is_demo: false })
  if (!staff) {
    await notify(await usersWithRole('admin'), { title: 'Шинэ боломжийн санал', body: row.title, link: '/app/admin?tab=approvals', kind: 'system', dedupe_key: 'opp-sug:' + row.id })
  }
  await audit(actor, staff ? 'opportunity.create' : 'opportunity.suggest', 'opportunities', row.id)
  return row
}

export async function reviewOpportunity(actor: Actor, id: string, approve: boolean) {
  requireRole(actor, 'admin', 'head')
  const o = await store.update('opportunities', id, { status: approve ? 'approved' : 'rejected' })
  if (o.suggested_by) await notify([o.suggested_by], { title: approve ? 'Таны санал болгосон боломж нийтлэгдлээ' : 'Таны санал болгосон боломжийг татгалзлаа', body: o.title, link: '/app/opportunities', kind: 'system', dedupe_key: null })
  await audit(actor, approve ? 'opportunity.approve' : 'opportunity.reject', 'opportunities', id)
}

export async function addOpportunityTip(actor: Actor, id: string, text: string) {
  requireRole(actor)
  const o = (await store.all('opportunities')).find((x) => x.id === id)
  if (!o || !text.trim()) return
  await store.update('opportunities', id, { tips: [...o.tips, { author: '@' + (actor.profile?.nickname || 'user'), text: text.trim() }] })
}

/* ---------------- applications ---------------- */
const FLOW: Record<AppStatus, AppStatus[]> = {
  applied: ['under_review', 'rejected'],
  under_review: ['interview', 'accepted', 'rejected'],
  interview: ['accepted', 'rejected'],
  accepted: ['in_progress', 'rejected'],
  in_progress: ['completed'],
  rejected: [],
  completed: [],
  withdrawn: [],
}
export const nextStatuses = (s: AppStatus) => FLOW[s]

async function reviewerCanAct(actor: Actor, app: Application) {
  if (isAdmin(actor)) return true
  if (!actor.roles.includes('org') || !actor.profile?.org_id) return false
  const orgId = app.kind === 'position'
    ? (await store.all('positions')).find((p) => p.id === app.ref_id)?.org_id
    : (await store.all('projects')).find((p) => p.id === app.ref_id)?.org_id
  return orgId === actor.profile.org_id
}

export async function apply(actor: Actor, input: Pick<Application, 'kind' | 'ref_id' | 'message' | 'cv' | 'portfolio_item_ids' | 'teammates' | 'team_name'>) {
  requireRole(actor, 'student')
  const all = await store.all('applications')
  if (all.some((a) => a.applicant_id === actor.id && a.ref_id === input.ref_id && a.status !== 'withdrawn')) throw new Error('Та энэ байр/төсөлд өргөдөл илгээсэн байна.')
  let orgId = ''
  let title = ''
  if (input.kind === 'position') {
    const p = (await store.all('positions')).find((x) => x.id === input.ref_id)
    if (!p || p.status !== 'open' || new Date(p.deadline).getTime() < Date.now()) throw new Error('Энэ байрны бүртгэл хаагдсан байна.')
    if (p.kind === 'absd') {
      const activeAbsd = all.filter((a) => a.applicant_id === actor.id && a.kind === 'position' && !['withdrawn', 'rejected'].includes(a.status))
      const positions = await store.all('positions')
      if (activeAbsd.filter((a) => positions.find((x) => x.id === a.ref_id)?.kind === 'absd').length >= 2) throw new Error('АБСД-д нэг оюутан хамгийн ихдээ 2 байгууллагад өргөдөл гаргана.')
    }
    orgId = p.org_id
    title = p.title
  } else {
    const p = (await store.all('projects')).find((x) => x.id === input.ref_id)
    if (!p || p.status !== 'open') throw new Error('Энэ төсөл өргөдөл хүлээн авахаа зогсоосон.')
    if (input.teammates.length + 1 > p.team_size) throw new Error(`Багийн хэмжээ ${p.team_size}-аас хэтэрч болохгүй.`)
    orgId = p.org_id
    title = p.title
  }
  const row = await store.insert('applications', {
    ...input,
    applicant_id: actor.id,
    status: 'applied',
    history: [{ status: 'applied', at: nowIso(), by: actor.id, note: '' }],
    interview_at: null,
    feedback: '',
  })
  const reviewers = (await store.all('profiles')).filter((p) => p.org_id === orgId).map((p) => p.id)
  await notify(reviewers, { title: 'Шинэ өргөдөл', body: title, link: '/app/review', kind: 'application', dedupe_key: 'app:' + row.id })
  if (input.teammates.length) await notify(input.teammates, { title: 'Таныг багт нэрлэлээ', body: `@${actor.profile?.nickname} "${title}"-д багаараа өргөдөл гаргалаа.`, link: '/app/applications', kind: 'application', dedupe_key: 'team:' + row.id })
  await audit(actor, 'application.create', 'applications', row.id, { kind: input.kind })
  return row
}

export async function withdraw(actor: Actor, appId: string) {
  const app = (await store.all('applications')).find((a) => a.id === appId)
  if (!app || app.applicant_id !== actor.id) throw new PermissionError()
  if (!['applied', 'under_review', 'interview'].includes(app.status)) throw new Error('Энэ шатанд цуцлах боломжгүй.')
  await store.update('applications', appId, { status: 'withdrawn', history: [...app.history, { status: 'withdrawn', at: nowIso(), by: actor.id, note: '' }] })
}

export async function setApplicationStatus(actor: Actor, appId: string, status: AppStatus, note = '', extra: Partial<Application> = {}) {
  const app = (await store.all('applications')).find((a) => a.id === appId)
  if (!app) throw new Error('Өргөдөл олдсонгүй.')
  if (!(await reviewerCanAct(actor, app))) throw new PermissionError('Зөвхөн тухайн байгууллагын төлөөлөгч эсвэл админ шийднэ.')
  if (!FLOW[app.status].includes(status)) throw new Error('Энэ төлөвт шилжүүлэх боломжгүй.')
  const updated = await store.update('applications', appId, { ...extra, status, history: [...app.history, { status, at: nowIso(), by: actor.id, note }] })

  if (app.kind === 'project' && status === 'accepted') await startProject(actor, updated)
  if (app.kind === 'position' && status === 'completed') await issueCertificate(actor, app.applicant_id, 'absd', app.ref_id)

  const members = [app.applicant_id, ...app.teammates]
  const label: Record<string, string> = { under_review: 'хянагдаж байна', interview: 'ярилцлагад урилаа', accepted: 'тэнцлээ 🎉', rejected: 'тэнцээгүй', in_progress: 'хэрэгжиж эхэллээ', completed: 'амжилттай дууслаа' }
  await notify(members, { title: `Таны өргөдөл ${label[status] || status}`, body: note || '', link: app.kind === 'project' ? `/app/projects/${app.ref_id}` : '/app/applications', kind: 'application', dedupe_key: null })
  await audit(actor, 'application.status', 'applications', appId, { status })
}

/* ---------------- positions (АБСД / internships) ---------------- */
export type PositionInput = Pick<Position, 'kind' | 'title' | 'description' | 'skills' | 'years' | 'programs' | 'deadline' | 'seats' | 'interview_info'>

export async function savePosition(actor: Actor, input: PositionInput, id?: string) {
  requireRole(actor, 'org', 'admin')
  const orgId = actor.profile?.org_id
  if (!input.title.trim()) throw new Error('Албан тушаалын нэр заавал.')
  if (id) {
    const p = (await store.all('positions')).find((x) => x.id === id)
    if (!p || (!isAdmin(actor) && p.org_id !== orgId)) throw new PermissionError()
    const row = await store.update('positions', id, input)
    await audit(actor, 'position.update', 'positions', id)
    return row
  }
  if (!orgId) throw new PermissionError('Байгууллагын бүртгэлтэй хэрэглэгч л байр нийтэлнэ.')
  const row = await store.insert('positions', { ...input, org_id: orgId, status: 'open', is_demo: false })
  const students = await usersWithRole('student')
  await notify(students, { title: input.kind === 'absd' ? 'Шинэ АБСД байр нээгдлээ' : 'Шинэ дадлагын байр', body: input.title, link: '/app/absd', kind: 'application', dedupe_key: 'pos:' + row.id })
  await audit(actor, 'position.create', 'positions', row.id)
  return row
}

export async function setPositionStatus(actor: Actor, id: string, status: Position['status']) {
  const p = (await store.all('positions')).find((x) => x.id === id)
  if (!p || (!isAdmin(actor) && !(actor.roles.includes('org') && actor.profile?.org_id === p.org_id))) throw new PermissionError()
  await store.update('positions', id, { status })
  await audit(actor, 'position.' + status, 'positions', id)
}

/* ---------------- micro-projects ---------------- */
export async function saveProject(actor: Actor, input: Pick<Project, 'title' | 'brief' | 'problem' | 'skills' | 'deliverables' | 'duration_weeks' | 'deadline' | 'team_size'>, id?: string) {
  requireRole(actor, 'org', 'admin')
  const orgId = actor.profile?.org_id
  if (!orgId && !isAdmin(actor)) throw new PermissionError('Байгууллагын бүртгэлтэй хэрэглэгч л төсөл нийтэлнэ.')
  if (id) {
    const row = await store.update('projects', id, input)
    await audit(actor, 'project.update', 'projects', id)
    return row
  }
  const row = await store.insert('projects', { ...input, org_id: orgId || 'org-nomadic', status: 'open', selected_application_id: null, completed_at: null, is_demo: false })
  await audit(actor, 'project.publish', 'projects', row.id)
  return row
}

async function startProject(actor: Actor, app: Application) {
  const project = (await store.all('projects')).find((p) => p.id === app.ref_id)
  if (!project) return
  await store.update('projects', project.id, { status: 'in_progress', selected_application_id: app.id })
  const members = await store.all('project_members')
  for (const [i, uid] of [app.applicant_id, ...app.teammates].entries()) {
    if (!members.some((m) => m.project_id === project.id && m.user_id === uid)) {
      await store.insert('project_members', { project_id: project.id, user_id: uid, role: i === 0 ? 'lead' : 'member' })
    }
  }
  const existing = (await store.all('milestones')).filter((m) => m.project_id === project.id)
  if (!existing.length) {
    const weeks = Math.max(2, project.duration_weeks)
    const plan = project.deliverables.length ? project.deliverables : ['Эхний хувилбар', 'Эцсийн хувилбар']
    for (const [i, title] of plan.entries()) {
      await store.insert('milestones', { project_id: project.id, title, due: days(Math.round(((i + 1) / plan.length) * weeks * 7)), status: 'todo', note: '', link: '', file: null, feedback: '' })
    }
  }
  // auto-decline the other open applications for this project
  const others = (await store.all('applications')).filter((a) => a.ref_id === project.id && a.id !== app.id && ['applied', 'under_review', 'interview'].includes(a.status))
  for (const o of others) {
    await store.update('applications', o.id, { status: 'rejected', history: [...o.history, { status: 'rejected', at: nowIso(), by: actor.id, note: 'Өөр баг сонгогдлоо.' }] })
  }
}

export async function submitMilestone(actor: Actor, milestoneId: string, note: string, link: string, file: Application['cv']) {
  const m = (await store.all('milestones')).find((x) => x.id === milestoneId)
  if (!m) return
  const isMember = (await store.all('project_members')).some((pm) => pm.project_id === m.project_id && pm.user_id === actor.id)
  if (!isMember) throw new PermissionError('Зөвхөн багийн гишүүд илгээнэ.')
  await store.update('milestones', milestoneId, { status: 'submitted', note, link, file })
  const p = (await store.all('projects')).find((x) => x.id === m.project_id)
  const reviewers = (await store.all('profiles')).filter((x) => x.org_id === p?.org_id).map((x) => x.id)
  await notify(reviewers, { title: 'Milestone илгээгдлээ', body: m.title, link: `/app/projects/${m.project_id}`, kind: 'project', dedupe_key: null })
}

async function canManageProject(actor: Actor, projectId: string) {
  if (isAdmin(actor)) return true
  const p = (await store.all('projects')).find((x) => x.id === projectId)
  return !!p && actor.roles.includes('org') && actor.profile?.org_id === p.org_id
}

export async function reviewMilestone(actor: Actor, milestoneId: string, approve: boolean, feedback: string) {
  const m = (await store.all('milestones')).find((x) => x.id === milestoneId)
  if (!m || !(await canManageProject(actor, m.project_id))) throw new PermissionError()
  await store.update('milestones', milestoneId, { status: approve ? 'approved' : 'changes', feedback })
  const members = (await store.all('project_members')).filter((pm) => pm.project_id === m.project_id).map((pm) => pm.user_id)
  await notify(members, { title: approve ? 'Milestone батлагдлаа' : 'Milestone-д засвар хэрэгтэй', body: m.title, link: `/app/projects/${m.project_id}`, kind: 'project', dedupe_key: null })
}

export async function commentOnProject(actor: Actor, projectId: string, body: string) {
  const isMember = (await store.all('project_members')).some((pm) => pm.project_id === projectId && pm.user_id === actor.id)
  if (!isMember && !(await canManageProject(actor, projectId))) throw new PermissionError('Зөвхөн баг болон байгууллага сэтгэгдэл бичнэ.')
  if (!body.trim()) return
  await store.insert('project_comments', { project_id: projectId, author_id: actor.id, body: body.trim() })
}

/** Evaluate + complete: issues certificates and portfolio entries automatically (FR-48, FR-49). */
export async function completeProject(actor: Actor, projectId: string, scores: { quality: number; communication: number; timeliness: number; impact: number }, comment: string) {
  if (!(await canManageProject(actor, projectId))) throw new PermissionError()
  const project = (await store.all('projects')).find((p) => p.id === projectId)
  if (!project || project.status !== 'in_progress') throw new Error('Зөвхөн хэрэгжиж буй төслийг дуусгана.')
  await store.insert('evaluations', { project_id: projectId, evaluator_id: actor.id, scores, comment })
  await store.update('projects', projectId, { status: 'completed', completed_at: nowIso() })
  if (project.selected_application_id) {
    const app = (await store.all('applications')).find((a) => a.id === project.selected_application_id)
    if (app && app.status !== 'completed') {
      const hist = [...app.history]
      if (app.status === 'accepted') hist.push({ status: 'in_progress', at: nowIso(), by: actor.id, note: '' })
      hist.push({ status: 'completed', at: nowIso(), by: actor.id, note: comment })
      await store.update('applications', app.id, { status: 'completed', history: hist })
    }
  }
  const members = (await store.all('project_members')).filter((m) => m.project_id === projectId).map((m) => m.user_id)
  for (const uid of members) await issueCertificate(actor, uid, 'project', projectId, scores)
  await audit(actor, 'project.complete', 'projects', projectId, { members: members.length })
}

export async function issueCertificate(actor: Actor, userId: string, kind: 'project' | 'seminar' | 'absd', refId: string, scores?: Record<string, number>) {
  const certs = await store.all('certificates')
  if (certs.some((c) => c.user_id === userId && c.ref_id === refId)) return
  const orgs = await store.all('organizations')
  let title = ''
  let issuer = 'ISMD тэнхим'
  let skills: string[] = []
  if (kind === 'project') {
    const p = (await store.all('projects')).find((x) => x.id === refId)
    title = p?.title || 'Micro-project'
    issuer = orgs.find((o) => o.id === p?.org_id)?.name || issuer
    skills = p?.skills || []
  } else if (kind === 'absd') {
    const p = (await store.all('positions')).find((x) => x.id === refId)
    title = (p?.title || 'АБСД') + ' — дадлага'
    issuer = orgs.find((o) => o.id === p?.org_id)?.name || issuer
    skills = p?.skills || []
  } else {
    const sm = (await store.all('seminars')).find((x) => x.id === refId)
    title = sm?.title || 'Семинар'
  }
  const cert = await store.insert('certificates', { user_id: userId, kind, title, issuer, code: shortCode(10), ref_id: refId, issued_at: nowIso() })
  const avg = scores ? (Object.values(scores).reduce((a, b) => a + b, 0) / Object.values(scores).length).toFixed(1) : null
  await store.insert('portfolio_items', {
    user_id: userId,
    type: kind === 'project' ? 'micro_project' : kind === 'absd' ? 'absd' : 'seminar',
    title,
    description: kind === 'project' ? `Бодит байгууллагын micro-project — ${issuer}.${avg ? ` Үнэлгээ: ${avg}/5.` : ''}` : kind === 'absd' ? `Ажлын байранд суурилсан дадлага — ${issuer}.` : 'Семинарт бүрэн хамрагдсан.',
    course: '',
    semester: '',
    links: [],
    files: [],
    skills,
    visibility: 'private',
    source: kind === 'project' ? 'project' : kind === 'absd' ? 'absd' : 'seminar',
    certificate_id: cert.id,
    verify_requested: false,
    verified_by: kind === 'seminar' ? null : actor.id,
    verified_at: kind === 'seminar' ? null : nowIso(),
  })
  await notify([userId], { title: 'Шинэ гэрчилгээ таны портфолиод нэмэгдлээ', body: title, link: '/app/portfolio', kind: 'project', dedupe_key: 'cert:' + cert.id })
  return cert
}
