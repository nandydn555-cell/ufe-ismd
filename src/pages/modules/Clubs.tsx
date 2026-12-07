import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, Shield, Users } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { useProfileMap } from '@/hooks/data'
import { Badge, Empty, PageHeader } from '@/components/ui/misc'
import { CharacterBust } from '@/components/character/CharacterRenderer'
import { useBase } from '../shared'

export default function Clubs() {
  const { t } = useLang()
  const base = useBase()
  const { userId } = useAuth()
  const clubs = useTable('clubs')
  const members = useTable('club_memberships')
  const pmap = useProfileMap()

  const rows = useMemo(
    () =>
      clubs
        .map((c) => {
          const approved = members.filter((m) => m.club_id === c.id && m.status === 'approved')
          const mine = members.find((m) => m.club_id === c.id && m.user_id === userId && m.status !== 'declined')
          return { c, approved, mine }
        })
        .sort((a, b) => Number(a.c.is_demo) - Number(b.c.is_demo) || b.approved.length - a.approved.length),
    [clubs, members, userId],
  )

  return (
    <div>
      <PageHeader
        title={t('Клубууд', 'Clubs')}
        description={t('Тэнхимийн оюутны клубууд. Сонирхсон клубтээ элсэх хүсэлт илгээж, арга хэмжээ, мэдээг нь дагаарай.', 'Student clubs of the department. Ask to join and follow their events and news.')}
      />
      {!rows.length ? (
        <Empty icon={<Shield />} title={t('Клуб бүртгэгдээгүй байна', 'No clubs yet')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ c, approved, mine }) => {
            const lead = c.lead_id ? pmap.get(c.lead_id) : undefined
            return (
              <li key={c.id}>
                <Link to={`${base}/clubs/${c.slug}`} className="group flex h-full flex-col rounded-panel border border-line bg-white p-5 shadow-soft transition-shadow hover:shadow-lift">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 place-items-center rounded-item bg-navy text-white">
                      <Shield className="size-5" aria-hidden />
                    </span>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {c.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                      {mine ? <Badge tone={mine.status === 'approved' ? 'leaf' : 'warn'}>{mine.status === 'approved' ? t('Гишүүн', 'Member') : t('Хүсэлт илгээсэн', 'Requested')}</Badge> : null}
                    </div>
                  </div>
                  <h2 className="mt-4 text-[17px] font-semibold text-ink group-hover:text-brand">{c.name}</h2>
                  <p className="mt-1 text-[13.5px] leading-6 text-muted">{c.tagline}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.focus.map((f) => (
                      <span key={f} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">{f}</span>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3 pt-5 text-[12.5px] text-muted">
                    <span className="flex items-center gap-2">
                      <span className="flex -space-x-2">
                        {approved.slice(0, 4).map((m) => (
                          <CharacterBust key={m.id} config={pmap.get(m.user_id)?.character} className="size-7 ring-2 ring-white" />
                        ))}
                      </span>
                      <Users className="size-3.5" aria-hidden /> {approved.length}
                    </span>
                    {lead ? <span>{t('Ахлагч', 'Lead')}: @{lead.nickname}</span> : null}
                    <ArrowUpRight className="size-4 text-line-2 group-hover:text-brand" aria-hidden />
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
