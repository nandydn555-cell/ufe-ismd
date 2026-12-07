import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AnnouncementCategory, AppStatus, CommunityCategory, OppType, Priority, Role, TicketStatus } from '@/types/db'

/* Mongolian is the primary language; English is secondary.
   Strings are written inline as t('Монгол', 'English') so each
   translation lives next to where it is used. */

export type Lang = 'mn' | 'en'
type Ctx = { lang: Lang; setLang: (l: Lang) => void; t: (mn: string, en: string) => string }
const LangContext = createContext<Ctx>({ lang: 'mn', setLang: () => {}, t: (mn) => mn })

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('ismd:lang') as Lang) || 'mn')
  const setLang = useCallback((l: Lang) => {
    localStorage.setItem('ismd:lang', l)
    setLangState(l)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo(() => ({ lang, setLang, t: (mn: string, en: string) => (lang === 'en' ? en : mn) }), [lang, setLang])
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

export const useLang = () => useContext(LangContext)

type Dict<K extends string> = Record<K, [string, string]>
export const pickL = <K extends string>(d: Dict<K>, k: K, lang: Lang) => (d[k] ? d[k][lang === 'en' ? 1 : 0] : k)

export const ROLE_L: Dict<Role> = {
  student: ['Оюутан', 'Student'],
  teacher: ['Багш', 'Teacher'],
  head: ['Тэнхимийн эрхлэгч', 'Department head'],
  admin: ['Админ / Нарийн бичиг', 'Administrator'],
  org: ['Байгууллага / Ментор', 'Organization rep'],
  alumni: ['Төгсөгч', 'Alumni'],
  counselor: ['Сэтгэл зүйн зөвлөх', 'Counselor'],
}

export const ANN_CAT_L: Dict<AnnouncementCategory> = {
  general: ['Ерөнхий мэдээлэл', 'General'],
  notice: ['Зар мэдээлэл', 'Notices'],
  course: ['Хичээлтэй холбоотой', 'Courses'],
  practice: ['Дадлагатай холбоотой', 'Internships'],
  absd: ['АБСД', 'Work-based learning'],
  thesis: ['Диплом', 'Thesis'],
  seminar: ['Семинар', 'Seminars'],
  scholarship: ['Тэтгэлэг', 'Scholarships'],
  club: ['Клуб', 'Clubs'],
}

export const PRIORITY_L: Dict<Priority> = {
  mandatory: ['Заавал', 'Mandatory'],
  important: ['Анхаарах', 'Important'],
  info: ['Мэдээлэл', 'Info'],
}

export const OPP_L: Dict<OppType> = {
  scholarship: ['Тэтгэлэг', 'Scholarship'],
  exchange: ['Солилцоо', 'Exchange'],
  international: ['Олон улсын хөтөлбөр', 'International program'],
  competition: ['Тэмцээн', 'Competition'],
  hackathon: ['Хакатон', 'Hackathon'],
  internship: ['Дадлага', 'Internship'],
  training: ['Сургалт', 'Training'],
  career: ['Ажлын байр', 'Career'],
}

export const APP_STATUS_L: Dict<AppStatus> = {
  applied: ['Илгээсэн', 'Applied'],
  under_review: ['Хянаж байна', 'Under review'],
  interview: ['Ярилцлага', 'Interview'],
  accepted: ['Тэнцсэн', 'Accepted'],
  rejected: ['Тэнцээгүй', 'Rejected'],
  in_progress: ['Хэрэгжүүлж байна', 'In progress'],
  completed: ['Дууссан', 'Completed'],
  withdrawn: ['Цуцалсан', 'Withdrawn'],
}

export const COMM_L: Dict<CommunityCategory> = {
  general: ['Ерөнхий хэлэлцүүлэг', 'General discussion'],
  ask: ['ISMD-ээс асуу', 'Ask ISMD'],
  coding: ['Кодын тусламж', 'Coding help'],
  team: ['Баг хайх', 'Team finder'],
  showcase: ['Төслийн үзэсгэлэн', 'Project showcase'],
  career: ['Карьерын яриа', 'Career talk'],
  internship: ['Дадлагын туршлага', 'Internship experiences'],
  whitehats: ['White Hats Club', 'White Hats Club'],
  fun: ['Мем ба хөгжилтэй', 'Memes & fun'],
  life: ['Оюутны амьдрал', 'Student life'],
}

export const TICKET_L: Dict<TicketStatus> = {
  new: ['Шинэ', 'New'],
  under_review: ['Хянаж байна', 'Under review'],
  assigned: ['Хариуцагчтай', 'Assigned'],
  resolved: ['Шийдсэн', 'Resolved'],
  closed: ['Хаасан', 'Closed'],
}

export const PROGRAMS = [
  'Мэдээллийн систем',
  'Бизнесийн мэдээллийн систем',
  'Мэдээллийн технологи',
  'Өгөгдлийн шинжилгээ',
] as const

export const PROGRAM_EN: Record<string, string> = {
  'Мэдээллийн систем': 'Information Systems',
  'Бизнесийн мэдээллийн систем': 'Business Information Systems',
  'Мэдээллийн технологи': 'Information Technology',
  'Өгөгдлийн шинжилгээ': 'Data Analytics',
}
export const programLabel = (p: string, lang: Lang) => (lang === 'en' ? PROGRAM_EN[p] || p : p)

export const SKILLS = [
  'Python', 'JavaScript', 'TypeScript', 'React', 'SQL', 'Java', 'C#', 'Excel', 'Power BI', 'Tableau',
  'UI/UX', 'Figma', 'Business Analysis', 'BPMN', 'Data Analysis', 'Machine Learning', 'Cybersecurity',
  'Networking', 'Cloud', 'Project Management', 'Public speaking', 'English', 'Accounting', 'ERP',
]
export const INTERESTS = [
  'AI', 'Өгөгдөл', 'Вэб хөгжүүлэлт', 'Мобайл апп', 'Кибер аюулгүй байдал', 'Бизнес шинжилгээ', 'Финтек',
  'Стартап', 'Дизайн', 'Судалгаа', 'Олон улсын туршлага', 'Хакатон', 'Сайн дурын ажил', 'Ногоон орчин',
]
export const CAREER_GOALS = [
  'Business Analyst', 'Systems Analyst', 'Software Engineer', 'Data Analyst', 'AI Engineer',
  'Product Manager', 'Cybersecurity Specialist', 'UI/UX Designer',
]
