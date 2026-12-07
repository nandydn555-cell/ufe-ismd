import { useState } from 'react'
import { GraduationCap, Heart, Mail, MapPin, MessageSquare, Search } from 'lucide-react'
import type { Faculty as FacultyRow } from '@/types/db'
import { useLang } from '@/lib/i18n'
import { relative } from '@/lib/time'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { respondFeedback, submitCourseFeedback } from '@/data/actions/support'
import { updateMyProfile } from '@/data/actions/profile'
import { useActor } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Checkbox, ChipSelect, Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'

/* Faculty directory (FR-66…FR-69): teaching style tags, moderated
   anonymous course feedback from students who took the course, kudos. */

const FB_TAGS = ['Тодорхой тайлбарладаг', 'Практик', 'Шударга үнэлдэг', 'Хариу хурдан', 'Ачаалал их', 'Сонирхолтой']

export default function Faculty() {
  const { t, lang } = useLang()
  const faculty = useTable('faculty')
  const fbs = useTable('course_feedback')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<FacultyRow | null>(null)
  const list = faculty.filter((f) => !q.trim() || [f.name, f.title, f.specialization.join(' '), f.courses.join(' ')].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div>
      <PageHeader title={t('Багш нар', 'Faculty')} description={t('Багш нарын чиглэл, хичээл, заах арга барил. Хичээлийг судалсан оюутнууд нэрээ нууцалж санал үлдээнэ.', 'Faculty, courses and teaching style. Students who took a course can leave anonymous feedback.')} />
      <div className="relative mb-5 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Нэр, хичээл, чиглэл…', 'Name, course, field…')} aria-label={t('Багш хайх', 'Search faculty')} />
      </div>
      {!list.length ? (
        <Empty icon={<GraduationCap />} title={t('Багш олдсонгүй', 'No faculty found')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((f) => {
            const kudos = fbs.filter((x) => x.faculty_id === f.id && x.kudos && x.status === 'approved').length
            return (
              <li key={f.id}>
                <button type="button" onClick={() => setOpen(f)} className="flex h-full w-full flex-col rounded-panel border border-line bg-white p-5 text-left shadow-soft hover:shadow-lift">
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-11 place-items-center rounded-full bg-navy font-display text-[18px] text-white">{f.name.slice(0, 1)}</span>
                    <div className="flex gap-1">
                      {f.is_sample ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                      {kudos ? <Badge tone="must"><Heart aria-hidden /> {kudos}</Badge> : null}
                    </div>
                  </div>
                  <h2 className="mt-3 text-[16px] font-semibold text-ink">{f.name}</h2>
                  <p className="text-[13px] text-muted">{f.title}</p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {f.specialization.map((s) => <span key={s} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">{s}</span>)}
                  </div>
                  <p className="mt-auto pt-3 text-[12.5px] text-muted">{f.courses.slice(0, 3).join(' · ')}</p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    <Badge tone="brand">{t(`${f.tags.practical}% практик`, `${f.tags.practical}% practical`)}</Badge>
                    <Badge>{f.tags.workload === 'high' ? t('Ачаалал их', 'Heavy load') : f.tags.workload === 'low' ? t('Ачаалал бага', 'Light load') : t('Дунд ачаалал', 'Medium load')}</Badge>
                    {f.tags.project ? <Badge>{t('Төсөлд суурилсан', 'Project-based')}</Badge> : null}
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {open ? <FacultyDialog f={open} onClose={() => setOpen(null)} lang={lang} /> : null}
    </div>
  )
}

function FacultyDialog({ f, onClose, lang }: { f: FacultyRow; onClose: () => void; lang: string }) {
  const { t } = useLang()
  const { has, profile } = useAuth()
  const actor = useActor()!
  const { run } = useToast()
  const fbs = useTable('course_feedback')
  const [course, setCourse] = useState(f.courses[0] || '')
  const [text, setText] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [kudos, setKudos] = useState(false)
  const [reply, setReply] = useState<Record<string, string>>({})
  const approved = fbs.filter((x) => x.faculty_id === f.id && x.status === 'approved').sort((a, b) => b.created_at.localeCompare(a.created_at))
  const isStudent = has('student')
  const took = profile?.completed_courses.includes(course)
  const isTeacher = has('teacher', 'head') && profile?.email === f.email
  return (
    <Dialog open onClose={onClose} size="lg" title={f.name} description={f.title}>
      <div className="grid gap-5">
        {f.background ? <p className="text-[14px] leading-6 text-ink-2">{f.background}</p> : null}
        <dl className="grid gap-3 text-[13.5px] sm:grid-cols-2">
          <div><dt className="text-[12px] text-muted">{t('Хичээлүүд', 'Courses')}</dt><dd className="text-ink">{f.courses.join(', ')}</dd></div>
          <div><dt className="text-[12px] text-muted">{t('Заах арга', 'Teaching')}</dt><dd className="text-ink">{f.methods || '—'}</dd></div>
          <div><dt className="text-[12px] text-muted">{t('Үнэлгээ', 'Grading')}</dt><dd className="text-ink">{f.tags.grading === 'exam' ? t('Шалгалтад суурилсан', 'Exam-based') : f.tags.grading === 'project' ? t('Төсөлд суурилсан', 'Project-based') : t('Холимог', 'Mixed')}{f.tags.group ? t(' · Багийн ажил', ' · Group work') : ''}</dd></div>
          <div className="flex flex-col gap-1">
            <a href={`mailto:${f.email}`} className="inline-flex items-center gap-1.5 font-semibold text-brand"><Mail className="size-3.5" aria-hidden /> {f.email}</a>
            <span className="inline-flex items-center gap-1.5 text-ink-2"><MapPin className="size-3.5" aria-hidden /> {f.office}</span>
          </div>
        </dl>

        <section>
          <h3 className="flex items-center gap-2 text-[14px] font-semibold text-ink"><MessageSquare className="size-4 text-brand" aria-hidden /> {t('Оюутнуудын санал', 'Student feedback')} · {approved.length}</h3>
          <ul className="mt-2 grid gap-2">
            {approved.map((x) => (
              <li key={x.id} className="rounded-item bg-canvas p-3">
                <p className="text-[12px] text-muted">{x.course} · {relative(x.created_at, lang)} {x.kudos ? '· ❤' : ''}</p>
                <p className="mt-1 text-[14px] text-ink-2">{x.text}</p>
                {x.tags.length ? <div className="mt-1.5 flex flex-wrap gap-1">{x.tags.map((g) => <Badge key={g}>{g}</Badge>)}</div> : null}
                {x.response ? <p className="mt-2 border-l-2 border-brand pl-2 text-[13px] text-ink"><b>{t('Багшийн хариу', 'Reply')}:</b> {x.response}</p> : null}
                {isTeacher && !x.response ? (
                  <div className="mt-2 flex gap-2">
                    <Input value={reply[x.id] || ''} onChange={(e) => setReply({ ...reply, [x.id]: e.target.value })} placeholder={t('Хариулах…', 'Reply…')} aria-label={t('Хариу', 'Reply')} />
                    <Button size="sm" onClick={() => void run(() => respondFeedback(actor, x.id, (reply[x.id] || '').trim()), t('Хариулагдлаа', 'Replied'))}>{t('Илгээх', 'Send')}</Button>
                  </div>
                ) : null}
              </li>
            ))}
            {!approved.length ? <li className="text-[13px] text-muted">{t('Батлагдсан санал алга.', 'No approved feedback yet.')}</li> : null}
          </ul>
        </section>

        {isStudent ? (
          <section className="rounded-item border border-line p-4">
            <h3 className="text-[14px] font-semibold text-ink">{t('Нэрээ нууцалж санал үлдээх', 'Leave anonymous feedback')}</h3>
            <p className="mt-1 text-[12.5px] text-muted">{t('Модератор хянасны дараа нийтлэгдэнэ. Багш таны нэрийг харахгүй.', 'Published after moderation. The teacher never sees your name.')}</p>
            <div className="mt-3 grid gap-3">
              <Select value={course} onChange={(e) => setCourse(e.target.value)} aria-label={t('Хичээл', 'Course')}>
                {f.courses.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
              {!took ? (
                <div className="flex flex-wrap items-center gap-2 rounded-item bg-warn-bg px-3 py-2 text-[13px] text-warn">
                  {t('Энэ хичээлийг судалсан гэж профайлдаа тэмдэглээгүй байна.', 'This course is not in your completed courses.')}
                  <Button size="sm" variant="secondary" onClick={() => void run(() => updateMyProfile(actor, { completed_courses: [...(profile?.completed_courses || []), course] }), t('Нэмэгдлээ', 'Added'))}>{t('Судалсан гэж нэмэх', 'Mark as taken')}</Button>
                </div>
              ) : null}
              <Field label={t('Санал', 'Feedback')}>{(id) => <Textarea id={id} rows={3} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
              <ChipSelect label={t('Шошго', 'Tags')} options={FB_TAGS} value={tags} onChange={setTags} max={3} />
              <Checkbox checked={kudos} onChange={setKudos} label={t('❤ Талархал илгээх', '❤ Send kudos')} />
              <Button className="justify-self-start" disabled={!took || text.trim().length < 10} onClick={() => void run(async () => { await submitCourseFeedback(actor, f.id, course, text.trim(), tags, kudos); setText(''); setTags([]); setKudos(false) }, t('Илгээгдлээ. Модератор хянана.', 'Sent for moderation.'))}>{t('Илгээх', 'Submit')}</Button>
            </div>
          </section>
        ) : null}
      </div>
    </Dialog>
  )
}
