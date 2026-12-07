import type { Opportunity, Profile } from '@/types/db'

/* Rule-based opportunity matching (FR-20).
   Score = weighted share of satisfied rules. Every rule is shown to the
   student, so the percentage is never a black box. Hard eligibility
   (year/program) caps the score when it fails. */

export interface MatchRule {
  key: 'year' | 'program' | 'skills' | 'interests' | 'goal'
  weight: number
  /** 0..1 */
  score: number
  mn: string
  en: string
  hard?: boolean
}

export interface MatchResult {
  percent: number
  eligible: boolean
  rules: MatchRule[]
}

const lc = (a: string[]) => a.map((s) => s.toLowerCase())
function overlap(want: string[], have: string[]) {
  if (!want.length) return { ratio: 1, hit: [] as string[], miss: [] as string[] }
  const h = new Set(lc(have))
  const hit = want.filter((w) => h.has(w.toLowerCase()))
  return { ratio: hit.length / want.length, hit, miss: want.filter((w) => !h.has(w.toLowerCase())) }
}

const GOAL_HINTS: Record<string, string[]> = {
  'Business Analyst': ['business analysis', 'bpmn', 'excel', 'power bi', 'бизнес шинжилгээ'],
  'Systems Analyst': ['bpmn', 'sql', 'business analysis'],
  'Software Engineer': ['react', 'javascript', 'typescript', 'python', 'java', 'вэб хөгжүүлэлт'],
  'Data Analyst': ['sql', 'python', 'power bi', 'tableau', 'data analysis', 'өгөгдөл'],
  'AI Engineer': ['python', 'machine learning', 'ai'],
  'Product Manager': ['project management', 'ui/ux', 'стартап'],
  'Cybersecurity Specialist': ['cybersecurity', 'networking', 'кибер аюулгүй байдал'],
  'UI/UX Designer': ['ui/ux', 'figma', 'дизайн'],
}

export function matchOpportunity(o: Opportunity, p: Profile): MatchResult {
  const rules: MatchRule[] = []

  const yearOk = !o.years.length || o.years.includes(p.year)
  rules.push({
    key: 'year', weight: 25, score: yearOk ? 1 : 0, hard: true,
    mn: o.years.length ? `Курс: ${o.years.join(', ')}-р курс ${yearOk ? '— таарч байна' : `— та ${p.year}-р курс`}` : 'Курсийн хязгаар байхгүй',
    en: o.years.length ? `Year: ${o.years.join(', ')} ${yearOk ? '— matches' : `— you are year ${p.year}`}` : 'No year restriction',
  })

  const progOk = !o.programs.length || o.programs.includes(p.program)
  rules.push({
    key: 'program', weight: 20, score: progOk ? 1 : 0, hard: true,
    mn: o.programs.length ? `Хөтөлбөр: ${progOk ? 'таны хөтөлбөр багтсан' : 'таны хөтөлбөр багтаагүй'}` : 'Бүх хөтөлбөрт нээлттэй',
    en: o.programs.length ? `Program: ${progOk ? 'yours is included' : 'yours is not included'}` : 'Open to all programs',
  })

  const sk = overlap(o.skills, p.skills)
  rules.push({
    key: 'skills', weight: 30, score: sk.ratio,
    mn: o.skills.length ? `Ур чадвар: ${sk.hit.length}/${o.skills.length}${sk.miss.length ? ` (дутуу: ${sk.miss.join(', ')})` : ''}` : 'Тусгай ур чадвар шаардахгүй',
    en: o.skills.length ? `Skills: ${sk.hit.length}/${o.skills.length}${sk.miss.length ? ` (missing: ${sk.miss.join(', ')})` : ''}` : 'No specific skills required',
  })

  const it = overlap(o.interests, p.interests)
  rules.push({
    key: 'interests', weight: 15, score: o.interests.length ? Math.min(1, it.hit.length / Math.max(1, Math.min(2, o.interests.length))) : 0.5,
    mn: o.interests.length ? `Сонирхол: ${it.hit.length ? it.hit.join(', ') + ' давхцсан' : 'давхцал алга'}` : 'Сонирхлын чиглэл заагаагүй',
    en: o.interests.length ? `Interests: ${it.hit.length ? 'overlap on ' + it.hit.join(', ') : 'no overlap'}` : 'No interest area given',
  })

  const hints = new Set(p.career_goals.flatMap((g) => GOAL_HINTS[g] || []))
  const tagset = lc([...o.skills, ...o.interests])
  const goalHit = tagset.some((t) => hints.has(t)) || p.preferred_opps.includes(o.type)
  rules.push({
    key: 'goal', weight: 10, score: goalHit ? 1 : 0,
    mn: goalHit ? 'Таны карьерын зорилго / сонгосон төрөлтэй нийцэж байна' : 'Карьерын зорилготой шууд холбоогүй',
    en: goalHit ? 'Fits your career goals / preferred types' : 'Not directly tied to your goals',
  })

  const total = rules.reduce((s, r) => s + r.weight, 0)
  let percent = Math.round((rules.reduce((s, r) => s + r.weight * r.score, 0) / total) * 100)
  const eligible = yearOk && progOk
  if (!eligible) percent = Math.min(percent, 35)
  return { percent, eligible, rules }
}
