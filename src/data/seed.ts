import type { Profile, Role, Tables } from '@/types/db'
import { mulberry, randomCharacter, type CharacterConfig } from '@/components/character/types'
import { days, hours } from '@/lib/time'

/* Demonstration data. Everything here is fictional and flagged with
   is_demo / is_sample so the UI can label it — no real students,
   organizations or staff are represented. */

export const SEED_VERSION = 7

const DEMO_HASH = '3d8697a7e111cd276af6f784c28715dcd6b1f851e49f7d85c9f6b78eac1cd02d' // "demo1234"
const DEMO_SALT = 'ISMDDEMOSALT2026'

type Seed = { [K in keyof Tables]: Tables[K][] }

const iso = (d: string) => d
let counter = 0
const sid = (p: string) => `${p}-${(++counter).toString(36).padStart(4, '0')}`

function baseProfile(over: Partial<Profile> & Pick<Profile, 'id' | 'email' | 'full_name' | 'nickname'>): Profile {
  return {
    created_at: days(-60),
    updated_at: days(-1),
    public_id: over.id.replace(/[^a-z0-9]/gi, '').slice(-10).toLowerCase(),
    year: 2,
    program: 'Мэдээллийн систем',
    group_name: '',
    character: randomCharacter(mulberry(over.nickname.length * 97 + 13)),
    interests: [],
    skills: [],
    career_goals: [],
    preferred_opps: [],
    clubs: [],
    notify: { inapp: true, email: true, telegram: false, digest: true },
    public_crowd: true,
    share: { year: true, program: true, skills: true, interests: true },
    portfolio_public: false,
    talent_visible: false,
    completed_courses: [],
    org_id: null,
    status: 'active',
    is_demo: true,
    last_active_at: days(-1),
    onboarded: true,
    ...over,
  }
}

const C = (over: Partial<CharacterConfig>, seed: number): CharacterConfig => ({ ...randomCharacter(mulberry(seed)), ...over })

export function buildSeed(): Seed {
  counter = 0
  const s: Seed = {
    auth_users: [], profiles: [], user_roles: [], organizations: [], announcements: [], announcement_reads: [], bookmarks: [],
    notifications: [], reminders: [], opportunities: [], saved_opportunities: [], positions: [], applications: [], projects: [],
    project_members: [], milestones: [], project_comments: [], evaluations: [], certificates: [], posts: [], comments: [],
    reactions: [], reports: [], team_requests: [], plants: [], plant_ownership: [], watering_logs: [], portfolio_items: [],
    seminars: [], seminar_registrations: [], seminar_feedback: [], topic_suggestions: [], topic_votes: [], mentors: [],
    mentor_bookings: [], mentor_goals: [], faculty: [], course_feedback: [], alumni_stories: [], talent_requests: [],
    wellbeing_questions: [], counseling_appointments: [], mood_checkins: [], tickets: [], improvements: [], thesis_topics: [],
    thesis_requests: [], internship_reports: [], clubs: [], club_memberships: [], audit_logs: [],
  }
  const role = (user_id: string, r: Role) => s.user_roles.push({ id: sid('role'), created_at: days(-60), user_id, role: r, granted_by: null })

  /* ---------------- organizations (fictional) ---------------- */
  const orgs = [
    { id: 'org-nomadic', name: 'Номадик Дата ХХК (жишээ)', industry: 'Өгөгдлийн шинжилгээ', description: 'Жижиг, дунд бизнест өгөгдлийн dashboard хийдэг стартап.', experience_notes: 'Өмнөх дадлагажигчид SQL, Power BI дээр бодит тайлан хийсэн. Менторын дэмжлэг сайн.' },
    { id: 'org-steppe', name: 'Steppe Fintech (demo)', industry: 'Финтек', description: 'Мобайл төлбөрийн шийдэл хөгжүүлдэг баг.', experience_notes: 'React Native, API тест дээр ажиллах боломжтой. Англи хэл давуу.' },
    { id: 'org-khokh', name: 'Хөх Тэнгэр Софт (жишээ)', industry: 'Програм хангамж', description: 'Төрийн бус байгууллагуудад ERP нэвтрүүлдэг компани.', experience_notes: 'Бизнес процесс загварчлал (BPMN), шаардлага цуглуулах туршлага олгоно.' },
    { id: 'org-green', name: 'Green Campus NGO (demo)', industry: 'Төрийн бус байгууллага', description: 'Их сургуулиудын ногоон орчны санаачилга.', experience_notes: 'Сайн дурын төсөл, өгөгдөл цуглуулах ажил.' },
    { id: 'org-alt', name: 'Алт Логистик (жишээ)', industry: 'Логистик', description: 'Агуулахын удирдлагын систем ашигладаг логистикийн компани.', experience_notes: 'Excel, SQL ашиглан нөөцийн тайлан боловсруулах.' },
  ]
  for (const o of orgs) s.organizations.push({ ...o, created_at: days(-90), website: '', is_demo: true })

  /* ---------------- demo accounts (one per role) ---------------- */
  const accounts: { id: string; email: string; name: string; nick: string; role: Role; ch: Partial<CharacterConfig>; extra?: Partial<Profile> }[] = [
    { id: 'u-student', email: 'demo.student@ufe.edu.mn', name: 'Демо Оюутан', nick: 'nomin.demo', role: 'student', ch: { hair: 'long', hairColor: '#3a2a21', top: 'ismd_hoodie', topColor: '#0052cc', bottom: 'jeans', glasses: 'round', pose: 'waving', expression: 'happy', skin: '#ecb88f' }, extra: { year: 2, skills: ['SQL', 'Excel', 'Python', 'Business Analysis'], interests: ['Өгөгдөл', 'Бизнес шинжилгээ', 'Хакатон', 'Олон улсын туршлага'], career_goals: ['Data Analyst', 'Business Analyst'], preferred_opps: ['scholarship', 'hackathon', 'internship'], completed_courses: ['Өгөгдлийн сан', 'Системийн шинжилгээ'] } },
    { id: 'u-teacher', email: 'demo.teacher@ufe.edu.mn', name: 'Б. Сарангэрэл (жишээ багш)', nick: 'teacher.demo', role: 'teacher', ch: { hair: 'bun', hairColor: '#1d1a19', top: 'blazer', topColor: '#1246a0', bottom: 'skirt', bottomColor: '#082452', glasses: 'square', shoes: 'formal', shoeColor: '#1d1a19', pose: 'standing', prop: 'books' }, extra: { year: 0, program: 'Мэдээллийн систем', public_crowd: false } },
    { id: 'u-head', email: 'demo.head@ufe.edu.mn', name: 'Д. Ганбаатар (жишээ эрхлэгч)', nick: 'head.demo', role: 'head', ch: { hair: 'short', hairColor: '#b8bcc4', top: 'blazer', topColor: '#082452', bottom: 'trousers', bottomColor: '#334155', facialHair: 'mustache', shoes: 'formal', shoeColor: '#1d1a19' }, extra: { year: 0, public_crowd: false } },
    { id: 'u-admin', email: 'demo.admin@ufe.edu.mn', name: 'Нарийн бичиг (жишээ)', nick: 'secretary.demo', role: 'admin', ch: { hair: 'bob', hairColor: '#6a4329', top: 'shirt', topColor: '#f8fafc', bottom: 'trousers', bottomColor: '#082452', prop: 'coffee' }, extra: { year: 0, public_crowd: false } },
    { id: 'u-org', email: 'demo.org@ufe.edu.mn', name: 'Номадик Дата — HR (жишээ)', nick: 'org.demo', role: 'org', ch: { hair: 'spiky', hairColor: '#1d1a19', top: 'jacket', topColor: '#334155', bottom: 'jeans', pose: 'laptop' }, extra: { year: 0, org_id: 'org-nomadic', public_crowd: false } },
    { id: 'u-alumni', email: 'demo.alumni@ufe.edu.mn', name: 'Төгсөгч (жишээ)', nick: 'alumni.demo', role: 'alumni', ch: { hair: 'curly', hairColor: '#3a2a21', top: 'sweater', topColor: '#7c5cd6', prop: 'laptop' }, extra: { year: 0, public_crowd: true, status: 'graduated' } },
    { id: 'u-counselor', email: 'demo.counselor@ufe.edu.mn', name: 'Сэтгэл зүйн зөвлөх (жишээ)', nick: 'counselor.demo', role: 'counselor', ch: { hair: 'ponytail', hairColor: '#a56a3b', top: 'sweater', topColor: '#3f9a6e', expression: 'happy' }, extra: { year: 0, public_crowd: false } },
  ]
  accounts.forEach((a, i) => {
    s.auth_users.push({ id: a.id, created_at: days(-120), email: a.email, salt: DEMO_SALT, password_hash: DEMO_HASH })
    s.profiles.push(baseProfile({ id: a.id, email: a.email, full_name: a.name, nickname: a.nick, character: C(a.ch, 500 + i), ...a.extra }))
    role(a.id, a.role)
    if (a.role !== 'student' && a.role !== 'alumni') role(a.id, 'student') // staff can see student views too
  })
  // the demo student's own entries are created live during the demo
  const stu = s.profiles.find((p) => p.id === 'u-student')!
  stu.public_crowd = true
  stu.onboarded = true

  /* ---------------- demo crowd (fictional students) ---------------- */
  const crowd: [string, number, string, string[], string[], Partial<CharacterConfig>][] = [
    ['pixel_naraa', 1, 'Мэдээллийн систем', ['Figma', 'UI/UX'], ['Дизайн', 'Мобайл апп'], { hair: 'bob', glasses: 'round', top: 'sweater' }],
    ['byte.bold', 3, 'Мэдээллийн технологи', ['Python', 'Machine Learning'], ['AI', 'Судалгаа'], { hair: 'short', headwear: 'headphones', prop: 'laptop' }],
    ['sql_saraa', 2, 'Бизнесийн мэдээллийн систем', ['SQL', 'Power BI'], ['Өгөгдөл', 'Финтек'], { hair: 'ponytail', top: 'ismd_tee' }],
    ['temuujin.dev', 4, 'Мэдээллийн систем', ['React', 'TypeScript'], ['Вэб хөгжүүлэлт', 'Стартап'], { hair: 'spiky', top: 'hoodie', backpack: true }],
    ['ану_ba', 2, 'Бизнесийн мэдээллийн систем', ['Business Analysis', 'BPMN'], ['Бизнес шинжилгээ'], { hair: 'long', prop: 'books' }],
    ['whitehat_tuguldur', 3, 'Мэдээллийн технологи', ['Cybersecurity', 'Networking'], ['Кибер аюулгүй байдал'], { hair: 'buzz', top: 'hoodie', topColor: '#082452', glasses: 'sunglasses' }],
    ['khulan.ux', 1, 'Мэдээллийн систем', ['Figma'], ['Дизайн', 'Сайн дурын ажил'], { hair: 'bun', earrings: true }],
    ['data_dorj', 4, 'Өгөгдлийн шинжилгээ', ['Python', 'Tableau', 'SQL'], ['Өгөгдөл', 'AI'], { hair: 'curly', facialHair: 'stubble' }],
    ['гэрэл_кодер', 2, 'Мэдээллийн технологи', ['JavaScript', 'React'], ['Вэб хөгжүүлэлт', 'Хакатон'], { hair: 'long', headwear: 'beanie' }],
    ['erdene.pm', 3, 'Бизнесийн мэдээллийн систем', ['Project Management', 'Excel'], ['Стартап'], { hair: 'short', top: 'shirt', prop: 'coffee' }],
    ['solongo_ai', 1, 'Өгөгдлийн шинжилгээ', ['Python'], ['AI', 'Олон улсын туршлага'], { hair: 'ponytail', glasses: 'square' }],
    ['bilguun.cloud', 4, 'Мэдээллийн технологи', ['Cloud', 'Java'], ['Вэб хөгжүүлэлт'], { hair: 'short', headwear: 'cap', backpack: true }],
    ['munkh.green', 2, 'Мэдээллийн систем', ['Excel'], ['Ногоон орчин', 'Сайн дурын ажил'], { hair: 'curly', top: 'ismd_tee', topColor: '#f8fafc' }],
    ['zaya.fintech', 3, 'Бизнесийн мэдээллийн систем', ['SQL', 'Accounting'], ['Финтек'], { hair: 'bob', top: 'blazer' }],
    ['oyuka_qa', 2, 'Мэдээллийн технологи', ['JavaScript'], ['Мобайл апп'], { hair: 'long', prop: 'laptop' }],
    ['ganzo.hack', 1, 'Мэдээллийн систем', ['Python', 'React'], ['Хакатон', 'Стартап'], { hair: 'spiky', top: 'ismd_hoodie', topColor: '#082452' }],
    ['amaraa.bi', 4, 'Өгөгдлийн шинжилгээ', ['Power BI', 'SQL', 'Excel'], ['Өгөгдөл', 'Бизнес шинжилгээ'], { hair: 'bun', glasses: 'round' }],
    ['tsetseg.design', 3, 'Мэдээллийн систем', ['UI/UX', 'Figma'], ['Дизайн'], { hair: 'ponytail', top: 'jacket' }],
    ['nyamaa.net', 2, 'Мэдээллийн технологи', ['Networking', 'Cybersecurity'], ['Кибер аюулгүй байдал'], { hair: 'buzz', backpack: true }],
    ['marla.erp', 4, 'Бизнесийн мэдээллийн систем', ['ERP', 'Business Analysis'], ['Бизнес шинжилгээ'], { hair: 'long', top: 'sweater' }],
    ['boldoo.ml', 3, 'Өгөгдлийн шинжилгээ', ['Machine Learning', 'Python'], ['AI'], { hair: 'short', glasses: 'square', top: 'hoodie' }],
    ['ujin_volunteer', 1, 'Мэдээллийн систем', ['Public speaking'], ['Сайн дурын ажил', 'Ногоон орчин'], { hair: 'curly', earrings: true, top: 'tshirt' }],
  ]
  crowd.forEach(([nick, year, program, skills, interests, ch], i) => {
    const id = 'd-' + (i + 1).toString().padStart(2, '0')
    s.profiles.push(
      baseProfile({
        id, email: `${id}@demo.invalid`, full_name: 'Демо оролцогч ' + (i + 1), nickname: nick, year, program, skills, interests,
        character: C({ ...ch, pose: (['walking', 'standing', 'waving', 'laptop'] as const)[i % 4] }, 1000 + i * 7),
        created_at: days(-40 + i), last_active_at: days(-(i % 9)),
        clubs: i % 5 === 0 ? ['club-whitehats'] : [],
        talent_visible: i % 3 === 0, portfolio_public: i % 4 === 0,
      }),
    )
    role(id, 'student')
  })
  const crowdIds = s.profiles.filter((p) => p.id.startsWith('d-')).map((p) => p.id)

  /* ---------------- announcements ---------------- */
  const A = (o: Partial<Tables['announcements']> & Pick<Tables['announcements'], 'title' | 'body' | 'category' | 'priority'>) =>
    s.announcements.push({
      id: sid('ann'), created_at: days(-3), audience_years: [], audience_programs: [], deadline: null, pinned: false, attachments: [],
      author_id: 'u-teacher', status: 'published', published_at: days(-3), club_id: null, is_demo: true, ...o,
    })
  A({ title: 'Бие даалт 2-ын хамгаалалтын хуваарь гарлаа', body: 'Системийн шинжилгээ ба зохиомж хичээлийн бие даалт 2-ын хамгаалалт ирэх долоо хоногт болно. Багууд хуваарьтай танилцаж, илтгэлийн файлаа deadline-аас өмнө системд байршуулна уу. Хоцорсон файлыг хүлээн авахгүй.', category: 'course', priority: 'mandatory', deadline: days(4), pinned: true, audience_years: [2, 3], published_at: days(-1), created_at: days(-1) })
  A({ title: 'АБСД 2027 хаврын бүртгэл эхэллээ', body: 'Ажлын байранд суурилсан дадлагад (АБСД) хамрагдах 3, 4-р курсийн оюутнууд байгууллагын жагсаалтаас сонголтоо хийж, өргөдлөө илгээнэ үү. Нэг оюутан хамгийн ихдээ 2 байгууллагад өргөдөл гаргана.', category: 'absd', priority: 'mandatory', deadline: days(9), audience_years: [3, 4], author_id: 'u-admin', created_at: days(-2), published_at: days(-2) })
  A({ title: 'Солилцооны хөтөлбөрийн мэдээлэл өгөх уулзалт', body: 'Гадаадын түнш их сургуулиудын нэг улирлын солилцооны хөтөлбөрийн талаар мэдээлэл өгөх уулзалт 305 тоот өрөөнд болно. Англи хэлний оноотой оюутнууд заавал ирээрэй.', category: 'scholarship', priority: 'important', deadline: days(2), created_at: days(-4), published_at: days(-4) })
  A({ title: 'Дипломын сэдэв сонголтын эцсийн хугацаа', body: '4-р курсийн оюутнууд дипломын сэдвээ сонгож, удирдагч багшдаа хүсэлт илгээх эцсийн хугацаа ойртлоо. Сэдвийн санг "Диплом" хэсгээс харна уу.', category: 'thesis', priority: 'mandatory', deadline: days(6), audience_years: [4], created_at: days(-5), published_at: days(-5) })
  A({ title: 'Data Visualization семинар — Power BI бодит жишээн дээр', body: 'Төгсөгч маань Power BI ашиглан бодит компанийн борлуулалтын dashboard хэрхэн хийдгийг үзүүлнэ. Бүртгэлийн тоо хязгаартай.', category: 'seminar', priority: 'info', created_at: days(-2), published_at: days(-2) })
  A({ title: 'Номын сангийн цагийн хуваарь өөрчлөгдлөө', body: 'Шалгалтын хугацаанд номын сан 08:00–22:00 цагт ажиллана. Бямба гарагт 10:00–18:00.', category: 'notice', priority: 'info', author_id: 'u-admin', created_at: days(-6), published_at: days(-6) })
  A({ title: 'White Hats Club: CTF дасгал сургуулилт', body: 'Кибер аюулгүй байдлын CTF дасгалд бүх курсийн оюутнууд нээлттэй. Зөөврийн компьютертэй ирээрэй.', category: 'club', priority: 'info', club_id: 'club-whitehats', deadline: days(12), created_at: days(-1), published_at: days(-1) })
  A({ title: 'Дадлагын тайлангийн загвар шинэчлэгдлээ', body: 'Мэргэжлийн дадлагын долоо хоногийн тайлан шинэ загвараар бөглөгдөнө. Хуучин загвараар илгээсэн тайланг буцаана.', category: 'practice', priority: 'important', audience_years: [3, 4], created_at: days(-8), published_at: days(-8) })
  A({ title: 'Ерөнхий хурал: тэнхимийн оюутны зөвлөлийн сонгууль', body: 'Оюутны зөвлөлийн шинэ гишүүдийг сонгох хурал болно. Нэр дэвшигчид өргөдлөө тэнхимийн нарийн бичигт өгнө.', category: 'general', priority: 'important', deadline: days(15), author_id: 'u-head', created_at: days(-1), published_at: days(-1) })
  A({ title: 'Ноорог: Хаврын улирлын хичээлийн хуваарь', body: 'Хаврын улирлын хуваарийн ноорог. Багш нар хянаж байна.', category: 'course', priority: 'info', status: 'draft', published_at: null, created_at: days(0) })

  // reads/acks by demo crowd so reach analytics are computed from data
  s.announcements.filter((a) => a.status === 'published').forEach((a, ai) => {
    crowdIds.forEach((uid, ui) => {
      if ((ui + ai) % 3 === 0) return
      s.announcement_reads.push({ id: sid('read'), created_at: days(-1), announcement_id: a.id, user_id: uid, read_at: days(-1), acknowledged_at: a.priority === 'mandatory' && (ui + ai) % 2 === 0 ? days(-1) : null })
    })
  })

  /* ---------------- opportunities ---------------- */
  const O = (o: Partial<Tables['opportunities']> & Pick<Tables['opportunities'], 'title' | 'type' | 'provider' | 'country' | 'funding' | 'description'>) =>
    s.opportunities.push({ id: sid('opp'), created_at: days(-10), deadline: days(20), years: [], programs: [], skills: [], interests: [], min_gpa: null, language: '', link: 'https://example.org', status: 'approved', suggested_by: null, tips: [], is_demo: true, ...o })
  O({ title: 'Data Analytics бакалаврын солилцооны тэтгэлэг', type: 'scholarship', provider: 'Түнш их сургууль (жишээ)', country: 'Өмнөд Солонгос', funding: 'full', deadline: days(18), years: [2, 3], skills: ['SQL', 'Python', 'Excel'], interests: ['Өгөгдөл', 'Олон улсын туршлага'], language: 'TOPIK 3 эсвэл IELTS 5.5', description: 'Нэг улирлын солилцоо: сургалтын төлбөр, байр, сарын тэтгэмж бүрэн санхүүжинэ. Өгөгдлийн шинжилгээний хичээлүүдийг кредит шилжүүлэлттэй судална.', tips: [{ author: 'Төгсөгч (жишээ)', text: 'Motivation letter-тээ өөрийн хийсэн бодит dashboard-ийн линкийг заавал оруулаарай.' }] })
  O({ title: 'Erasmus+ мэдээллийн системийн солилцоо', type: 'exchange', provider: 'Европын түнш их сургууль (жишээ)', country: 'Польш', funding: 'partial', deadline: days(32), years: [2, 3, 4], programs: ['Мэдээллийн систем', 'Бизнесийн мэдээллийн систем'], skills: ['English', 'Business Analysis'], interests: ['Олон улсын туршлага'], language: 'IELTS 6.0', description: 'Сургалтын төлбөрөөс чөлөөлөгдөж, амьжиргааны тэтгэмж авна. Нислэгийн зардлыг оюутан хариуцна.' })
  O({ title: 'Хакатон 2026: Ухаалаг кампус', type: 'hackathon', provider: 'ISMD тэнхим', country: 'Монгол', funding: 'none', deadline: days(5), skills: ['React', 'Python', 'UI/UX'], interests: ['Хакатон', 'Стартап', 'Вэб хөгжүүлэлт'], description: '48 цагийн хакатон. 3–5 хүний баг. Шилдэг 3 баг байгууллагын менторшип авна.' })
  O({ title: 'Финтек инновацийн тэмцээн', type: 'competition', provider: 'Steppe Fintech (demo)', country: 'Монгол', funding: 'none', deadline: days(26), years: [3, 4], skills: ['Business Analysis', 'Excel'], interests: ['Финтек', 'Стартап'], description: 'Санхүүгийн хүртээмжийг нэмэгдүүлэх бизнес санаа, прототипийн тэмцээн.' })
  O({ title: 'Google Data Analytics онлайн сургалтын тэтгэлэг', type: 'training', provider: 'Сургалтын түнш (жишээ)', country: 'Онлайн', funding: 'full', deadline: days(11), skills: ['Excel', 'SQL'], interests: ['Өгөгдөл'], description: 'Онлайн гэрчилгээт сургалтын төлбөрийг 100% хамруулна. 6 сарын хугацаатай.' })
  O({ title: 'Японы MEXT судалгааны тэтгэлэг', type: 'international', provider: 'Элчин сайдын яам (жишээ)', country: 'Япон', funding: 'full', deadline: days(45), years: [4], skills: ['English'], interests: ['Судалгаа', 'Олон улсын туршлага', 'AI'], min_gpa: 3.2, language: 'JLPT N3 давуу', description: 'Магистрын өмнөх судлаачийн хөтөлбөр. Бүрэн тэтгэлэг.' })
  O({ title: 'Junior Business Analyst — зуны дадлага', type: 'internship', provider: 'Хөх Тэнгэр Софт (жишээ)', country: 'Монгол', funding: 'partial', deadline: days(14), years: [3, 4], programs: ['Бизнесийн мэдээллийн систем', 'Мэдээллийн систем'], skills: ['Business Analysis', 'BPMN', 'SQL'], interests: ['Бизнес шинжилгээ'], description: '8 долоо хоногийн цалинтай дадлага. Шаардлага цуглуулах, процесс загварчлах.' })
  O({ title: 'Кибер аюулгүй байдлын CTF тэмцээн', type: 'competition', provider: 'White Hats Club', country: 'Монгол', funding: 'none', deadline: days(8), skills: ['Cybersecurity', 'Networking'], interests: ['Кибер аюулгүй байдал'], description: 'Онлайн CTF. Бүх курст нээлттэй. Шагналт байр эзэлсэн баг олон улсын тэмцээнд оролцоно.' })
  O({ title: 'Junior Data Analyst ажлын байр', type: 'career', provider: 'Номадик Дата ХХК (жишээ)', country: 'Монгол', funding: 'none', deadline: days(21), years: [4], skills: ['SQL', 'Power BI', 'Python'], interests: ['Өгөгдөл'], description: 'Төгсөх курсийн оюутанд зориулсан бүтэн цагийн ажлын байр.' })
  O({ title: 'Ногоон кампус сайн дурын хөтөлбөр', type: 'training', provider: 'Green Campus NGO (demo)', country: 'Монгол', funding: 'none', deadline: days(30), interests: ['Ногоон орчин', 'Сайн дурын ажил'], description: 'Кампусын ногоон байгууламжийн өгөгдөл цуглуулах, сайн дурын ажил.' })
  O({ title: 'AI Summer School (санал болгосон)', type: 'training', provider: 'Онлайн зуны сургууль (жишээ)', country: 'Онлайн', funding: 'partial', deadline: days(40), skills: ['Python', 'Machine Learning'], interests: ['AI'], description: 'Оюутны санал болгосон боломж — админ хянаж байна.', status: 'pending', suggested_by: 'd-02' })

  /* ---------------- АБСД / internship positions ---------------- */
  const PZ = (o: Partial<Tables['positions']> & Pick<Tables['positions'], 'org_id' | 'kind' | 'title' | 'description'>) =>
    s.positions.push({ id: sid('pos'), created_at: days(-7), skills: [], years: [3, 4], programs: [], deadline: days(9), seats: 3, interview_info: 'Ярилцлага онлайнаар 20 минут үргэлжилнэ.', status: 'open', is_demo: true, ...o })
  PZ({ org_id: 'org-nomadic', kind: 'absd', title: 'Өгөгдлийн шинжээч (АБСД)', description: 'Харилцагчийн өгөгдлийг цэвэрлэж, долоо хоног тутмын Power BI тайлан бэлтгэнэ. Менторын хяналттай.', skills: ['SQL', 'Power BI', 'Excel'] })
  PZ({ org_id: 'org-khokh', kind: 'absd', title: 'Бизнес шинжээч (АБСД)', description: 'ERP нэвтрүүлэлтийн төсөлд шаардлага цуглуулах, BPMN процесс зураглах.', skills: ['Business Analysis', 'BPMN'], seats: 2 })
  PZ({ org_id: 'org-alt', kind: 'absd', title: 'Агуулахын системийн туслах (АБСД)', description: 'Агуулахын удирдлагын системийн өгөгдөл, тайлан, хэрэглэгчийн дэмжлэг.', skills: ['Excel', 'SQL', 'ERP'], deadline: days(16) })
  PZ({ org_id: 'org-steppe', kind: 'internship', title: 'Frontend хөгжүүлэгч дадлагажигч', description: 'React дээр мобайл төлбөрийн вэб апп-ын хэсгүүдийг хөгжүүлнэ.', skills: ['React', 'TypeScript'], years: [2, 3, 4], deadline: days(12) })
  PZ({ org_id: 'org-nomadic', kind: 'internship', title: 'QA тестер дадлагажигч', description: 'Гараар болон автомат тест бичих.', skills: ['JavaScript'], years: [2, 3], deadline: days(20) })
  const pos0 = s.positions[0]
  s.applications.push({ id: sid('app'), created_at: days(-3), kind: 'position', ref_id: pos0.id, applicant_id: 'd-17', teammates: [], team_name: '', message: 'Power BI дээр 3 төсөл хийсэн туршлагатай.', cv: null, portfolio_item_ids: [], status: 'interview', history: [{ status: 'applied', at: days(-3), by: 'd-17', note: '' }, { status: 'under_review', at: days(-2), by: 'u-org', note: '' }, { status: 'interview', at: days(-1), by: 'u-org', note: 'Пүрэв гарагт 15:00' }], interview_at: days(2), feedback: '' })
  s.applications.push({ id: sid('app'), created_at: days(-2), kind: 'position', ref_id: pos0.id, applicant_id: 'd-08', teammates: [], team_name: '', message: 'Python, Tableau туршлагатай.', cv: null, portfolio_item_ids: [], status: 'applied', history: [{ status: 'applied', at: days(-2), by: 'd-08', note: '' }], interview_at: null, feedback: '' })

  /* ---------------- micro-projects ---------------- */
  const PJ = (o: Partial<Tables['projects']> & Pick<Tables['projects'], 'org_id' | 'title' | 'brief' | 'problem'>) => {
    const p = { id: sid('prj'), created_at: days(-6), skills: [], deliverables: [], duration_weeks: 4, deadline: days(10), team_size: 3, status: 'open' as const, selected_application_id: null, completed_at: null, is_demo: true, ...o }
    s.projects.push(p)
    return p
  }
  const p1 = PJ({ org_id: 'org-nomadic', title: 'Борлуулалтын dashboard 4 долоо хоногт', brief: 'Жижиг кофе шопын сүлжээний борлуулалтын өгөгдлөөр удирдлагад зориулсан dashboard хийх.', problem: 'Салбар бүрийн борлуулалтыг Excel-ээр гараар нэгтгэдэг тул долоо хоногийн тайлан 2 өдөр хоцордог.', skills: ['SQL', 'Power BI', 'Excel'], deliverables: ['Өгөгдлийн загвар', 'Power BI dashboard', '1 хуудас зөвлөмж'], duration_weeks: 4, team_size: 3 })
  PJ({ org_id: 'org-green', title: 'Кампусын ургамлын тооллогын апп', brief: 'Сайн дурынхан ургамлыг QR-ээр бүртгэж, арчилгаа тэмдэглэх энгийн вэб апп.', problem: 'Ургамлын бүртгэл цаасан дээр хөтлөгддөг, хэн усалсан нь тодорхойгүй.', skills: ['React', 'UI/UX'], deliverables: ['Прототип', 'Хэрэглэгчийн тест 5 хүнтэй', 'Эх код'], duration_weeks: 6, deadline: days(14), team_size: 4 })
  PJ({ org_id: 'org-khokh', title: 'Худалдан авалтын процессын BPMN зураглал', brief: 'ТББ-ын худалдан авалтын одоогийн процессыг зураглаж, сайжруулах санал боловсруулах.', problem: 'Худалдан авалтын батлалт 3 гарын үсэгтэй, дунджаар 9 хоног болдог.', skills: ['BPMN', 'Business Analysis'], deliverables: ['As-is BPMN', 'To-be BPMN', 'Сайжруулалтын санал'], duration_weeks: 2, deadline: days(7), team_size: 2 })
  PJ({ org_id: 'org-alt', title: 'Нөөцийн урьдчилсан таамаглал (Python)', brief: 'Агуулахын 12 сарын өгөгдлөөр бараа дуусах эрсдлийг таамаглах энгийн загвар.', problem: 'Эрэлт ихтэй бараа сар бүр 2–3 удаа дуусдаг.', skills: ['Python', 'Data Analysis'], deliverables: ['Jupyter notebook', 'Таамаглалын тайлан'], duration_weeks: 5, deadline: days(18), team_size: 3 })
  const pDone = PJ({ org_id: 'org-nomadic', title: 'Харилцагчийн санал асуулгын шинжилгээ', brief: 'Онлайн дэлгүүрийн 800 харилцагчийн санал асуулгыг шинжлэх.', problem: 'Санал хүсэлтийг ангилах, давтамжийг харах хэрэгсэл байхгүй.', skills: ['Excel', 'Data Analysis'], deliverables: ['Ангилал', 'Тайлан'], duration_weeks: 3, deadline: days(-30), status: 'completed', completed_at: days(-12), created_at: days(-50) })
  s.project_members.push({ id: sid('pm'), created_at: days(-40), project_id: pDone.id, user_id: 'd-17', role: 'lead' }, { id: sid('pm'), created_at: days(-40), project_id: pDone.id, user_id: 'd-08', role: 'member' })
  s.evaluations.push({ id: sid('ev'), created_at: days(-12), project_id: pDone.id, evaluator_id: 'u-org', scores: { quality: 5, communication: 4, timeliness: 5, impact: 4 }, comment: 'Ангиллын арга маш ойлгомжтой. Удирдлага тайланг шууд ашиглаж эхэлсэн.' })
  for (const uid of ['d-17', 'd-08']) {
    const cert = { id: sid('cert'), created_at: days(-12), user_id: uid, kind: 'project' as const, title: pDone.title, issuer: 'Номадик Дата ХХК (жишээ)', code: 'DEMO' + uid.slice(-2) + 'P1', ref_id: pDone.id, issued_at: days(-12) }
    s.certificates.push(cert)
    s.portfolio_items.push({ id: sid('pf'), created_at: days(-12), user_id: uid, type: 'micro_project', title: pDone.title, description: 'Бодит байгууллагын micro-project. Үнэлгээ: 4.5/5', course: '', semester: '2026 намар', links: [], files: [], skills: pDone.skills, visibility: 'public', source: 'project', certificate_id: cert.id, verify_requested: false, verified_by: 'u-org', verified_at: days(-12) })
  }
  s.applications.push({ id: sid('app'), created_at: days(-4), kind: 'project', ref_id: p1.id, applicant_id: 'd-03', teammates: ['d-17'], team_name: 'Dashboard Duo', message: 'Бид хоёул Power BI-ийн хичээл дээр хамт ажилласан.', cv: null, portfolio_item_ids: [], status: 'under_review', history: [{ status: 'applied', at: days(-4), by: 'd-03', note: '' }, { status: 'under_review', at: days(-2), by: 'u-org', note: '' }], interview_at: null, feedback: '' })

  /* ---------------- community ---------------- */
  const POST = (author: string, category: Tables['posts']['category'], title: string, body: string, ago: number, o: Partial<Tables['posts']> = {}) => {
    const p: Tables['posts'] = { id: sid('post'), created_at: hours(-ago), author_id: author, category, title, body, code: '', code_lang: '', tags: [], attachments: [], team_skills: [], team_size: 0, team_open: false, hidden: false, edited_at: null, is_demo: true, ...o }
    s.posts.push(p)
    return p
  }
  const pt1 = POST('d-04', 'team', 'Хакатонд React хөгжүүлэгч хайж байна', 'Ухаалаг кампус хакатонд оролцох гэж байгаа. Манай багт UI/UX хийх хүн байгаа, React дээр frontend хийх 1 хүн хэрэгтэй. Сонирхвол хүсэлт илгээгээрэй!', 3, { team_skills: ['React', 'TypeScript'], team_size: 4, team_open: true, tags: ['hackathon'] })
  const pt2 = POST('d-11', 'coding', 'Python dictionary дээр KeyError гараад байна', 'Өгөгдлийн сангийн бие даалт хийж байгаад доорх кодонд KeyError гарсан. Яагаад гэдгийг тайлбарлаж өгөх хүн байна уу?', 6, { code: "scores = {'naraa': 90}\nprint(scores['bold'])", code_lang: 'python', tags: ['python'] })
  const pt3 = POST('d-06', 'whitehats', 'CTF-д бэлдэх 5 нөөц', 'Эхлэн суралцагчдад зориулсан CTF дасгалын сайтууд болон бичлэгүүдийн жагсаалт. Энэ долоо хоногийн дасгал дээр уулзъя.', 20, { tags: ['ctf', 'security'] })
  POST('d-10', 'career', 'Business Analyst болохын тулд ямар хичээлд анхаарах вэ?', 'Дээд курсийнхнаасаа асуумаар байна: BA ажлын байранд ороход аль хичээл хамгийн их хэрэг болсон бэ?', 30)
  POST('d-17', 'internship', 'Номадик Датад хийсэн micro-project-ийн туршлага', 'Харилцагчийн санал асуулгын шинжилгээг 3 долоо хоногт хийж дуусгалаа. Хамгийн их сурсан зүйл бол удирдлагад ойлгомжтой тайлан бичих байлаа.', 50, { tags: ['micro-project'] })
  POST('d-01', 'showcase', 'Оюутны хоолны газрын захиалгын апп-ын прототип', 'Figma дээр хийсэн прототипоо хуваалцъя. Санал шүүмж хүлээж байна!', 44, { tags: ['figma', 'ux'] })
  POST('d-13', 'life', 'Номын сангийн 3 давхарт чимээгүй өрөө нээгдсэн', 'Шалгалтын үеэр бэлдэх газар хайж байгаа хүмүүст. Залгуур олонтой!', 12)
  POST('d-16', 'fun', 'Код compile болсон мөч vs production дээр ажилласан мөч', 'Хоёр өөр сэтгэгдэл 😄 Та бүхэн хамгийн инээдтэй bug-аа хуваалцаарай.', 9)
  POST('d-05', 'ask', 'АБСД-д 2 байгууллагад зэрэг өргөдөл өгч болох уу?', 'Зарлал дээр хамгийн ихдээ 2 гэж байсан. Нэгэнд нь тэнцвэл нөгөөг нь яах вэ?', 15)
  POST('d-09', 'general', 'Хакатоны баг бүрдүүлэх уулзалт хийх үү?', 'Баасан гарагт 16:00 цагт 2-р байрны лобби-д баг хайж байгаа бүх хүмүүс уулзъя гэж санал болгож байна.', 2)
  const C2 = (post_id: string, author: string, body: string, ago: number, parent_id: string | null = null) => {
    const c = { id: sid('cmt'), created_at: hours(-ago), post_id, parent_id, author_id: author, body, hidden: false }
    s.comments.push(c)
    return c
  }
  const c1 = C2(pt2.id, 'd-02', "'bold' гэсэн түлхүүр dictionary-д байхгүй учраас KeyError гарч байна. scores.get('bold', 0) гэж бичвэл алдаа гарахгүй.", 5)
  C2(pt2.id, 'd-11', 'Ойлголоо, баярлалаа! get() ашигладаг болъё.', 4, c1.id)
  C2(pt1.id, 'd-09', 'Би React дээр 2 жил ажилласан. Хүсэлт илгээлээ!', 2)
  C2(pt3.id, 'd-19', 'Маш хэрэгтэй жагсаалт байна. Баярлалаа!', 18)
  C2(pt3.id, 'd-21', 'Эхлэгчдэд аль нь хамгийн тохиромжтой вэ?', 16)
  s.team_requests.push({ id: sid('tr'), created_at: hours(-2), post_id: pt1.id, user_id: 'd-09', message: 'React, TypeScript-ээр 2 төсөл хийсэн.', status: 'pending' })
  s.posts.forEach((p, i) => crowdIds.slice(0, (i * 3) % 11 + 2).forEach((u) => s.reactions.push({ id: sid('rx'), created_at: hours(-1), user_id: u, target_kind: 'post', target_id: p.id })))

  /* ---------------- Green Friend ---------------- */
  const species = [['Цахирмаа', 'Хлорофитум'], ['Ногоон найз', 'Монстера'], ['Хаврын дуу', 'Фикус'], ['Тэнгэр', 'Сансевиера'], ['Бодлогын мод', 'Замиокулкас'], ['Нарлаг', 'Алоэ вера'], ['Мөнх ногоон', 'Потос'], ['Цэцэглэг', 'Спатифиллум'], ['Тайван', 'Пеперомия'], ['Шинэ эхлэл', 'Калатея'], ['Хүсэл', 'Кактус'], ['Найдвар', 'Бегони'], ['Ус гүйх', 'Папоротник'], ['Од', 'Хоя']]
  const locs = ['2-р байр, 205 тоот', '2-р байр, коридор', 'Номын сан, 3 давхар', '2-р байр, 305 тоот', 'Оюутны амралтын өрөө', 'Компьютерийн лаб 1']
  species.forEach(([name, sp], i) => {
    const owner = i < 7 ? crowdIds[i * 3 % crowdIds.length] : null
    const plant = { id: sid('plant'), created_at: days(-200), code: 'PL-' + (101 + i), name, species: sp, location: locs[i % locs.length], variant: i % 6, status: owner ? ('owned' as const) : ('available' as const), owner_id: owner, planted_at: days(-200 + i * 5), is_demo: true }
    s.plants.push(plant)
    if (owner) {
      s.plant_ownership.push({ id: sid('own'), created_at: days(-60), plant_id: plant.id, user_id: owner, from_at: days(-60), to_at: null, how: i % 2 ? 'chosen' : 'assigned' })
      const checks = i === 4 ? [-9] : [-1, -3, -5, -7, -10, -12].slice(0, 6 - (i % 3))
      for (const d of checks) s.watering_logs.push({ id: sid('w'), created_at: days(d), plant_id: plant.id, user_id: owner, points: 10, via: 'qr' })
    }
  })
  // inheritance history example
  const inherited = s.plants[1]
  s.plant_ownership.unshift({ id: sid('own'), created_at: days(-400), plant_id: inherited.id, user_id: 'u-alumni', from_at: days(-400), to_at: days(-60), how: 'assigned' })

  /* ---------------- seminars ---------------- */
  const SM = (o: Partial<Tables['seminars']> & Pick<Tables['seminars'], 'title' | 'description' | 'speaker' | 'mode' | 'starts_at'>) => {
    const x = { id: sid('sem'), created_at: days(-10), ends_at: new Date(new Date(o.starts_at).getTime() + 90 * 60000).toISOString(), location: '2-р байр, 401 тоот', link: '', capacity: 30, recording_url: '', materials: [], attendance_code: 'ISMD' + (100 + counter), club_id: null, created_by: 'u-teacher', is_demo: true, ...o }
    s.seminars.push(x)
    return x
  }
  const sm1 = SM({ title: 'Power BI бодит жишээн дээр', description: 'Борлуулалтын өгөгдлөөс удирдлагын dashboard хүртэл. Зөөврийн компьютертэй ирнэ.', speaker: 'Төгсөгч, Data Analyst (жишээ)', mode: 'hybrid', starts_at: days(3), link: 'https://meet.example.org/ismd-powerbi', capacity: 25 })
  SM({ title: 'CV ба LinkedIn профайл бичих', description: 'Ажил олгогчийн нүдээр CV-г хэрхэн уншдаг вэ. Бодит CV-нүүд дээр шууд зөвлөгөө.', speaker: 'HR мэргэжилтэн (жишээ)', mode: 'offline', starts_at: days(8), capacity: 40 })
  SM({ title: 'Prompt engineering оюутнуудад', description: 'AI хэрэгслийг сурах, судалгаанд ёс зүйтэй ашиглах.', speaker: 'Б. Сарангэрэл (жишээ багш)', mode: 'online', starts_at: days(13), link: 'https://meet.example.org/ismd-ai', capacity: 100 })
  const smPast = SM({ title: 'Git ба GitHub эхлэгчдэд', description: 'Багаар код хамтран бичих үндэс.', speaker: 'White Hats Club', mode: 'offline', starts_at: days(-14), recording_url: 'https://video.example.org/git-intro', materials: [{ name: 'Слайд (PDF)', url: 'https://example.org/git-slides.pdf' }], club_id: 'club-whitehats' })
  crowdIds.slice(0, 12).forEach((u, i) => s.seminar_registrations.push({ id: sid('sr'), created_at: days(-20), seminar_id: smPast.id, user_id: u, status: 'registered', attended_at: i % 4 ? days(-14) : null }))
  crowdIds.slice(4, 26).forEach((u) => s.seminar_registrations.push({ id: sid('sr'), created_at: days(-2), seminar_id: sm1.id, user_id: u, status: 'registered', attended_at: null }))
  crowdIds.slice(0, 8).forEach((u, i) => s.seminar_feedback.push({ id: sid('sf'), created_at: days(-13), seminar_id: smPast.id, user_id: u, useful: 3 + (i % 3), comment: i % 2 ? 'Практик дасгал их байсан нь сайн.' : '' }))
  const t1 = { id: sid('topic'), created_at: days(-9), title: 'Docker ба deployment-ийн үндэс', description: 'Төслөө интернэтэд хэрхэн гаргах вэ', user_id: 'd-04', status: 'open' as const }
  const t2 = { id: sid('topic'), created_at: days(-6), title: 'Ярилцлагад бэлдэх: SQL даалгавар', description: 'Ажлын ярилцлагын SQL асуултууд', user_id: 'd-17', status: 'open' as const }
  const t3 = { id: sid('topic'), created_at: days(-3), title: 'UX судалгааг хэрхэн хийх', description: '', user_id: 'd-01', status: 'open' as const }
  s.topic_suggestions.push(t1, t2, t3)
  crowdIds.slice(0, 9).forEach((u) => s.topic_votes.push({ id: sid('tv'), created_at: days(-2), topic_id: t2.id, user_id: u }))
  crowdIds.slice(5, 11).forEach((u) => s.topic_votes.push({ id: sid('tv'), created_at: days(-2), topic_id: t1.id, user_id: u }))
  crowdIds.slice(10, 13).forEach((u) => s.topic_votes.push({ id: sid('tv'), created_at: days(-1), topic_id: t3.id, user_id: u }))

  /* ---------------- mentors ---------------- */
  const slots = (offsets: number[]) => offsets.map((h) => hours(h))
  const MT = (o: Partial<Tables['mentors']> & Pick<Tables['mentors'], 'name' | 'kind' | 'headline' | 'expertise' | 'bio'>) =>
    s.mentors.push({ id: sid('mentor'), created_at: days(-30), user_id: null, company: '', formats: ['online'], slots: slots([26, 50, 74, 98]), is_demo: true, ...o })
  MT({ name: 'Төгсөгч (жишээ)', user_id: 'u-alumni', kind: 'alumni', headline: 'Data Analyst, 2022 оны төгсөгч', company: 'Номадик Дата (жишээ)', expertise: ['Data Analysis', 'SQL', 'Power BI', 'Career'], bio: 'Анхны ажилд орох, портфолио бүрдүүлэхэд тусална.', formats: ['online', 'offline'] })
  MT({ name: 'Product Manager ментор (жишээ)', kind: 'professional', headline: 'Финтек компанийн Product Manager', company: 'Steppe Fintech (demo)', expertise: ['Product', 'Startup', 'UI/UX'], bio: 'Санаагаа бүтээгдэхүүн болгох, хэрэглэгчийн судалгаа.' })
  MT({ name: '4-р курсийн оюутан ментор (жишээ)', kind: 'senior', headline: 'Хакатоны 2 удаагийн аварга', expertise: ['React', 'Hackathon', 'Study skills'], bio: 'Доод курсийнхандаа хичээл, хакатонд бэлдэхэд тусална.', formats: ['offline'] })
  MT({ name: 'Кибер аюулгүй байдлын мэргэжилтэн (жишээ)', kind: 'professional', headline: 'Security Engineer', expertise: ['Cybersecurity', 'Networking', 'Career'], bio: 'CTF, гэрчилгээ, карьерын замын талаар.' })
  MT({ name: 'Бизнес шинжээч ментор (жишээ)', kind: 'alumni', headline: 'Senior Business Analyst, 2018 оны төгсөгч', company: 'Хөх Тэнгэр Софт (жишээ)', expertise: ['Business Analysis', 'BPMN', 'Career'], bio: 'Шаардлага цуглуулах, баримт бичиг, ярилцлагын бэлтгэл.' })

  /* ---------------- faculty (sample profiles) ---------------- */
  const F = (o: Partial<Tables['faculty']> & Pick<Tables['faculty'], 'name' | 'title' | 'specialization' | 'courses' | 'tags'>) =>
    s.faculty.push({ id: sid('fac'), created_at: days(-100), background: '', email: 'teacher@example.org', office: '2-р байр', methods: '', is_sample: true, ...o })
  F({ name: 'Б. Сарангэрэл (жишээ)', title: 'Дэд профессор', background: 'Мэдээллийн системийн магистр, 12 жил заасан.', specialization: ['Системийн шинжилгээ', 'BPMN'], courses: ['Системийн шинжилгээ', 'Бизнес процессын менежмент'], methods: 'Кейс дээр суурилсан, багийн төсөл.', tags: { practical: 75, project: true, group: true, workload: 'medium', grading: 'project' } })
  F({ name: 'Г. Батбаяр (жишээ)', title: 'Ахлах багш', background: 'Програм хангамжийн инженер, салбарт 6 жил ажилласан.', specialization: ['Вэб хөгжүүлэлт', 'Өгөгдлийн сан'], courses: ['Өгөгдлийн сан', 'Вэб програмчлал'], methods: 'Лабораторийн дасгал, долоо хоног бүр жижиг даалгавар.', tags: { practical: 85, project: true, group: false, workload: 'high', grading: 'mixed' } })
  F({ name: 'Н. Оюунчимэг (жишээ)', title: 'Профессор', background: 'Эдийн засгийн ухааны доктор.', specialization: ['Мэдээллийн системийн менежмент', 'Судалгааны арга зүй'], courses: ['Системийн шинжилгээ', 'Судалгааны арга зүй'], methods: 'Лекц, уншлага, эссе.', tags: { practical: 35, project: false, group: false, workload: 'medium', grading: 'exam' } })
  F({ name: 'Э. Тэмүүлэн (жишээ)', title: 'Багш', background: 'Data Scientist, магистр.', specialization: ['Машин сургалт', 'Python'], courses: ['Өгөгдлийн шинжилгээ', 'Өгөгдлийн сан'], methods: 'Jupyter notebook дээр шууд код бичих.', tags: { practical: 80, project: true, group: true, workload: 'medium', grading: 'project' } })
  F({ name: 'С. Мөнхзул (жишээ)', title: 'Ахлах багш', background: 'Кибер аюулгүй байдлын CISSP гэрчилгээтэй.', specialization: ['Сүлжээ', 'Кибер аюулгүй байдал'], courses: ['Сүлжээний үндэс', 'Мэдээллийн аюулгүй байдал'], methods: 'Лаб, CTF маягийн дасгал.', tags: { practical: 70, project: false, group: true, workload: 'high', grading: 'mixed' } })
  F({ name: 'Д. Ганбаатар (жишээ)', title: 'Тэнхимийн эрхлэгч, профессор', background: 'Мэдээллийн технологийн менежментийн доктор.', specialization: ['IT стратеги', 'ERP'], courses: ['ERP систем', 'Бизнес процессын менежмент'], methods: 'Зочин илтгэгч, байгууллагын кейс.', tags: { practical: 55, project: true, group: true, workload: 'low', grading: 'mixed' } })
  s.course_feedback.push(
    { id: sid('cf'), created_at: days(-40), faculty_id: s.faculty[0].id, course: 'Системийн шинжилгээ', user_id: 'd-05', text: 'Кейсүүд нь бодит байгууллагынх байсан тул ажил дээр шууд хэрэг болсон.', tags: ['Практик', 'Багаар ажиллах'], kudos: true, status: 'approved', response: 'Баярлалаа! Ирэх улиралд шинэ кейс нэмнэ.' },
    { id: sid('cf'), created_at: days(-35), faculty_id: s.faculty[2].id, course: 'Системийн шинжилгээ', user_id: 'd-10', text: 'Онолын суурь маш сайн, уншлага их байсан.', tags: ['Онол', 'Уншлага их'], kudos: false, status: 'approved', response: '' },
    { id: sid('cf'), created_at: days(-20), faculty_id: s.faculty[1].id, course: 'Өгөгдлийн сан', user_id: 'd-04', text: 'Даалгавар их боловч SQL-ийг үнэхээр сурсан.', tags: ['Ачаалал өндөр', 'Практик'], kudos: true, status: 'approved', response: '' },
  )

  /* ---------------- alumni stories (with consent) ---------------- */
  const AL = (name: string, grad_year: number, roleT: string, company: string, industry: string, story: string) =>
    s.alumni_stories.push({ id: sid('al'), created_at: days(-80), name, grad_year, role: roleT, company, industry, story, consent: true, is_demo: true })
  AL('Төгсөгч А (жишээ)', 2022, 'Data Analyst', 'Номадик Дата (жишээ)', 'Өгөгдөл', '3-р курст micro-project хийснээр анхны ажлын байрны санал авсан. Портфолио маань ярилцлагын гол сэдэв болсон.')
  AL('Төгсөгч Б (жишээ)', 2020, 'Product Manager', 'Steppe Fintech (demo)', 'Финтек', 'Бизнес шинжээчээр эхэлж, 3 жилийн дараа бүтээгдэхүүний менежер болсон.')
  AL('Төгсөгч В (жишээ)', 2023, 'Security Analyst', 'Банкны салбар (жишээ)', 'Кибер аюулгүй байдал', 'White Hats Club-ийн CTF тэмцээнүүд намайг энэ салбарт авчирсан.')
  AL('Төгсөгч Г (жишээ)', 2021, 'Systems Analyst', 'Хөх Тэнгэр Софт (жишээ)', 'Програм хангамж', 'АБСД-ээр очсон байгууллагадаа үлдэж ажилласан.')

  /* ---------------- clubs ---------------- */
  s.clubs.push(
    { id: 'club-whitehats', created_at: days(-300), name: 'White Hats Club', slug: 'white-hats', tagline: 'Кибер аюулгүй байдлыг ёс зүйтэйгээр суралцъя', description: 'Тэнхимийн кибер аюулгүй байдлын клуб. CTF дасгал, семинар, тэмцээнд хамтдаа бэлддэг. Бүх курсийн оюутнуудад нээлттэй.', focus: ['CTF', 'Сүлжээ', 'Ёс зүйтэй хакинг'], lead_id: 'd-06', is_demo: false },
    { id: 'club-data', created_at: days(-120), name: 'Data Circle (жишээ)', slug: 'data-circle', tagline: 'Өгөгдлөөр түүх ярих', description: 'Өгөгдлийн шинжилгээ, визуалчлалыг бодит өгөгдөл дээр хамтдаа сурдаг бүлэг.', focus: ['SQL', 'Power BI', 'Python'], lead_id: 'd-17', is_demo: true },
    { id: 'club-design', created_at: days(-90), name: 'UX Studio (жишээ)', slug: 'ux-studio', tagline: 'Хэрэглэгчийг ойлгож зохион бүтээх', description: 'UI/UX, хэрэглэгчийн судалгаа, прототипийн клуб.', focus: ['Figma', 'UX судалгаа'], lead_id: 'd-01', is_demo: true },
  )
  crowdIds.forEach((u, i) => {
    const club = i % 5 === 0 ? 'club-whitehats' : i % 5 === 2 ? 'club-data' : i % 5 === 4 ? 'club-design' : null
    if (club) s.club_memberships.push({ id: sid('cm'), created_at: days(-30), club_id: club, user_id: u, status: i === 20 ? 'pending' : 'approved', role: s.clubs.find((c) => c.id === club)!.lead_id === u ? 'lead' : 'member', motivation: '' })
  })

  /* ---------------- tickets & "You said — we did" ---------------- */
  s.tickets.push(
    { id: sid('tk'), created_at: days(-5), user_id: 'd-13', anonymous: false, receipt: 'TK7Q2M', category: 'suggestion', subject: 'Лабын компьютерт Python суулгах', body: 'Компьютерийн лаб 1-ийн машинуудад Python 3.12 болон VS Code суулгаж өгөхийг хүсье.', form: {}, status: 'assigned', assignee_id: 'u-admin', sla_due: days(2), responses: [{ by: 'u-admin', body: 'IT албанд хүсэлт илгээлээ. Энэ долоо хоногт суулгана.', at: days(-3) }] },
    { id: sid('tk'), created_at: days(-2), user_id: null, anonymous: true, receipt: 'AN93KD', category: 'complaint', subject: 'Хичээлийн хуваарь давхцаж байна', body: '3-р курсийн 2 сонгон хичээл ижил цагт орж байна.', form: {}, status: 'new', assignee_id: null, sla_due: days(1), responses: [] },
    { id: sid('tk'), created_at: days(-9), user_id: 'd-05', anonymous: false, receipt: 'DC44PL', category: 'document', subject: 'Тодорхойлолт авах', body: '', form: { purpose: 'Тэтгэлэгт бүртгүүлэх', language: 'Англи' }, status: 'resolved', assignee_id: 'u-admin', sla_due: days(-6), responses: [{ by: 'u-admin', body: 'Тодорхойлолт бэлэн болсон. Тэнхимээс авна уу.', at: days(-7) }] },
  )
  s.improvements.push(
    { id: sid('imp'), created_at: days(-40), said: 'Мэдээ олон групп дээр тарж, чухал зүйлээ алддаг.', did: 'Нэг feed + "Заавал" шошго + Deadline Radar нэвтрүүллээ.', ticket_id: null, done_at: days(-30) },
    { id: sid('imp'), created_at: days(-25), said: 'Шалгалтын үеэр номын сан эрт хаагддаг.', did: 'Шалгалтын хугацаанд 22:00 хүртэл ажиллуулахаар тохиролцлоо.', ticket_id: null, done_at: days(-6) },
    { id: sid('imp'), created_at: days(-15), said: 'Лабын компьютерт хөгжүүлэлтийн програм дутуу.', did: 'Python, VS Code суулгах хүсэлтийг IT албанд шилжүүлсэн.', ticket_id: null, done_at: days(-3) },
  )

  /* ---------------- thesis topics ---------------- */
  const TT = (title: string, description: string, fi: number, status: 'available' | 'taken' = 'available') =>
    s.thesis_topics.push({ id: sid('th'), created_at: days(-60), title, description, supervisor_id: s.faculty[fi].id, status, proposed_by: null })
  TT('Их сургуулийн мэдээллийн урсгалын хүртээмжийг хэмжих загвар', 'Мэдээ уншсан хувь, сувгийн үр нөлөөг шинжлэх.', 0)
  TT('Жижиг бизнесийн борлуулалтын таамаглалд ML ашиглах', 'Python, цаг хугацааны цуваа.', 3)
  TT('ТББ-ын худалдан авалтын процессын дижитал шилжилт', 'BPMN, ERP модуль сонголт.', 5)
  TT('Оюутны кибер эрүүл ахуйн мэдлэгийн судалгаа', 'Судалгаа, сургалтын санал.', 4)
  TT('Ногоон кампусын өгөгдөлд суурилсан менежмент', 'IoT мэдрэгч, dashboard.', 1, 'taken')
  TT('Чатбот ашиглан тэнхимийн FAQ автоматжуулах', 'NLP, хэрэглэгчийн туршилт.', 3)

  return s
}

export const DEMO_IDS = { student: 'u-student', teacher: 'u-teacher', admin: 'u-admin', org: 'u-org' }
void iso
