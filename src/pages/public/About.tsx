import { Link } from 'react-router'
import { Briefcase, ExternalLink, GraduationCap, HeartHandshake, MessagesSquare, Radar, Sparkles, Sprout } from 'lucide-react'
import { PROGRAMS, programLabel, useLang } from '@/lib/i18n'
import { useTable } from '@/data/store'
import { Badge } from '@/components/ui/misc'
import { ButtonLink } from '@/components/ui/button'

/* About the department and the hub. Figures shown here are counted from
   live data; nothing about the department is invented. */

export default function About() {
  const { t, lang } = useLang()
  const faculty = useTable('faculty')
  const clubs = useTable('clubs')
  const pillars = [
    { icon: Radar, mn: 'Мэдээлэл алдахгүй', en: 'Never miss a notice', dmn: 'Зарлал, хугацаа, сануулга нэг дор. Заавал унших мэдээг баталгаажуулна.', den: 'Notices, deadlines and reminders in one place, with read-confirmation for mandatory ones.' },
    { icon: Sparkles, mn: 'Боломжийг олох', en: 'Find opportunities', dmn: 'Тэтгэлэг, солилцоо, тэмцээн, дадлага — танд яагаад тохирохыг тайлбарлана.', den: 'Scholarships, exchanges, competitions and internships — with the reason each one fits you.' },
    { icon: Briefcase, mn: 'Бодит туршлага', en: 'Real experience', dmn: 'АБСД, бичил төсөл, гэрчилгээ, портфолио — бүгд нэг урсгалаар.', den: 'Work-based learning, micro-projects, certificates and portfolio in one flow.' },
    { icon: MessagesSquare, mn: 'Хамтдаа суралцах', en: 'Learn together', dmn: 'Асуулт, кодын тусламж, баг хайх, клуб, семинар, ментор.', den: 'Questions, code help, team finder, clubs, seminars and mentors.' },
    { icon: Sprout, mn: 'Ногоон найз', en: 'Green Friend', dmn: 'Оюутан бүр тэнхимийн нэг ургамлыг асарч, QR-ээр check-in хийнэ.', den: 'Each student cares for one plant in the department and checks in by QR.' },
    { icon: HeartHandshake, mn: 'Дэмжлэг', en: 'Support', dmn: 'Нууцлалтай сэтгэл зүйн зөвлөгөө, санал хүсэлтийн ил тод хариу.', den: 'Confidential counselling and transparent answers to feedback.' },
  ]
  return (
    <div className="mx-auto max-w-5xl">
      <section className="py-6 md:py-10">
        <p className="text-[13px] font-semibold text-brand">{t('Санхүү, эдийн засгийн их сургууль', 'University of Finance and Economics')}</p>
        <h1 className="mt-2 max-w-3xl font-display text-[38px] leading-[1.05] tracking-[-0.02em] text-ink md:text-[56px]">
          {t('Мэдээллийн системийн тэнхим', 'Information Systems Department')}
        </h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-7 text-ink-2">
          {t(
            'ISMD Student Hub бол тэнхимийн оюутнууд, багш нар, төгсөгчид, хамтрагч байгууллагуудыг нэг дижитал орчинд холбох платформ. Мэдээлэл, мэдлэг, боломж, хамтын ажиллагааг нэг дор нэгтгэнэ.',
            'ISMD Student Hub connects the department’s students, faculty, alumni and partner organisations in one digital space — information, knowledge, opportunities and collaboration together.',
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink to="/join">{t('Нэгдэх', 'Join the hub')}</ButtonLink>
          <a href="https://www.ufe.edu.mn" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-item border border-line bg-white px-4 text-sm font-semibold text-ink hover:bg-sky/40">
            ufe.edu.mn <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
      </section>

      <section className="grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-2 lg:grid-cols-3" aria-label={t('Hub юу хийдэг вэ', 'What the hub does')}>
        {pillars.map((p) => (
          <div key={p.en} className="bg-white p-6">
            <p.icon className="size-6 text-brand" aria-hidden />
            <h2 className="mt-4 text-[16px] font-semibold text-ink">{lang === 'en' ? p.en : p.mn}</h2>
            <p className="mt-1.5 text-[14px] leading-6 text-muted">{lang === 'en' ? p.den : p.dmn}</p>
          </div>
        ))}
      </section>

      <section className="mt-12 grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-[26px] text-ink">{t('Хөтөлбөрүүд', 'Programmes')}</h2>
          <ul className="mt-4 grid gap-2">
            {PROGRAMS.map((p) => (
              <li key={p} className="flex items-center gap-3 rounded-item border border-line bg-white px-4 py-3 text-[14.5px] font-medium text-ink">
                <GraduationCap className="size-4 text-brand" aria-hidden /> {programLabel(p, lang)}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px] text-muted">{t('Хөтөлбөрийн жагсаалтыг тэнхимийн админ шинэчилнэ.', 'The programme list is maintained by the department admin.')}</p>
        </div>
        <div>
          <h2 className="font-display text-[26px] text-ink">{t('Хамт олон', 'People')}</h2>
          <p className="mt-4 text-[14.5px] leading-7 text-ink-2">
            {t(`Hub-д ${faculty.length} багшийн профайл, ${clubs.length} клуб бүртгэлтэй байна.`, `The hub lists ${faculty.length} faculty profiles and ${clubs.length} clubs.`)}{' '}
            {faculty.some((f) => f.is_sample) ? <Badge tone="demo">{t('Багшийн мэдээлэл жишээ', 'Faculty data is sample')}</Badge> : null}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/clubs" className="text-[14px] font-semibold text-brand">{t('Клубуудыг үзэх', 'Browse clubs')}</Link>
            <span className="text-line-2">·</span>
            <Link to="/community" className="text-[14px] font-semibold text-brand">Community</Link>
            <span className="text-line-2">·</span>
            <Link to="/privacy" className="text-[14px] font-semibold text-brand">{t('Нууцлал', 'Privacy')}</Link>
          </div>
        </div>
      </section>
    </div>
  )
}
