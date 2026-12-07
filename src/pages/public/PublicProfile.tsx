import { Link, useParams } from 'react-router'
import { Award, ExternalLink, Lock, ShieldCheck } from 'lucide-react'
import { programLabel, useLang } from '@/lib/i18n'
import { fmtDate } from '@/lib/time'
import { useLoaded, useTable } from '@/data/store'
import { CharacterRenderer } from '@/components/character/CharacterRenderer'
import { Badge, Empty, Loading } from '@/components/ui/misc'
import { PORTFOLIO_TYPE_L } from '../shared'

/* Shareable portfolio at /u/<public id>. Only what the student marked
   public is shown; the auth id and real email never appear. */

export default function PublicProfile() {
  const { publicId } = useParams()
  const { t, lang } = useLang()
  const profiles = useTable('profiles')
  const items = useTable('portfolio_items')
  const certs = useTable('certificates')
  const loaded = useLoaded('profiles', 'portfolio_items')
  if (!loaded) return <Loading />
  const p = profiles.find((x) => x.public_id === publicId)
  if (!p || !p.portfolio_public) {
    return <Empty icon={<Lock />} title={t('Энэ портфолио нийтэд нээлттэй биш байна', 'This portfolio is not public')}>{t('Эзэмшигч нь портфолиогоо хувийн болгосон эсвэл холбоос буруу байна.', 'The owner has made it private, or the link is wrong.')}</Empty>
  }
  const list = items.filter((i) => i.user_id === p.id && i.visibility === 'public').sort((a, b) => b.created_at.localeCompare(a.created_at))
  return (
    <div className="mx-auto max-w-4xl">
      <header className="flex flex-col items-center gap-6 rounded-panel border border-line bg-white p-6 shadow-soft sm:flex-row sm:items-end md:p-8">
        <CharacterRenderer config={p.character} motion="idle" className="h-44 w-auto shrink-0" title={'@' + p.nickname} />
        <div className="min-w-0 flex-1 text-center sm:text-left">
          <h1 className="font-display text-[34px] leading-tight text-ink">@{p.nickname}</h1>
          <p className="mt-1 text-[14.5px] text-muted">
            {[p.share.program ? programLabel(p.program, lang) : null, p.share.year && p.year ? t(`${p.year}-р курс`, `Year ${p.year}`) : null, 'ISMD · UFE'].filter(Boolean).join(' · ')}
          </p>
          {p.share.skills && p.skills.length ? (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {p.skills.map((s) => (
                <Badge key={s} tone="brand">{s}</Badge>
              ))}
            </div>
          ) : null}
          {p.is_demo ? <Badge tone="demo" className="mt-3">{t('Жишээ профайл', 'Sample profile')}</Badge> : null}
        </div>
      </header>

      <h2 className="mt-8 text-[15px] font-semibold text-ink">{t('Портфолио', 'Portfolio')} · {list.length}</h2>
      {!list.length ? (
        <p className="mt-3 text-[14px] text-muted">{t('Нийтэд нээлттэй бүтээл алга.', 'No public work yet.')}</p>
      ) : (
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {list.map((i) => {
            const cert = i.certificate_id ? certs.find((c) => c.id === i.certificate_id) : undefined
            return (
              <li key={i.id} className="rounded-panel border border-line bg-white p-5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge>{lang === 'en' ? PORTFOLIO_TYPE_L[i.type][1] : PORTFOLIO_TYPE_L[i.type][0]}</Badge>
                  {i.verified_at ? (
                    <Badge tone="leaf">
                      <ShieldCheck aria-hidden /> {t('Баталгаажсан', 'Verified')}
                    </Badge>
                  ) : null}
                </div>
                <h3 className="mt-2 text-[15.5px] font-semibold text-ink">{i.title}</h3>
                {i.description ? <p className="mt-1 text-[13.5px] leading-6 text-muted">{i.description}</p> : null}
                <p className="mt-2 text-[12px] text-muted">{[i.course, i.semester, fmtDate(i.created_at, lang)].filter(Boolean).join(' · ')}</p>
                <div className="mt-3 flex flex-wrap gap-3 text-[13px]">
                  {i.links.map((l) => (
                    <a key={l} href={l} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand">
                      <ExternalLink className="size-3.5" aria-hidden /> {new URL(l).hostname}
                    </a>
                  ))}
                  {cert ? (
                    <Link to={`/verify/${cert.code}`} className="inline-flex items-center gap-1 font-semibold text-leaf">
                      <Award className="size-3.5" aria-hidden /> {t('Гэрчилгээ шалгах', 'Check certificate')}
                    </Link>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
