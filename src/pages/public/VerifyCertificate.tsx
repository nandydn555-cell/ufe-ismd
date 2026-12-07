import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Award, CircleExclamationPoint, Search, ShieldCheck } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { fmtDate } from '@/lib/time'
import type { Certificate } from '@/types/db'
import { store, useTable, useLoaded } from '@/data/store'
import { rpc } from '@/data/supabase-backend'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/form'
import { Loading } from '@/components/ui/misc'

/* Public certificate check: employers type or scan the code printed on a
   certificate and see who earned it, for what, and when. */

type Verified = Pick<Certificate, 'kind' | 'title' | 'issuer' | 'code' | 'issued_at'> & { holder_name: string | null }

/** Look a certificate up by its code. Supabase mode asks the database (verify_certificate),
    so visitors never download the certificate table; demo mode reads the local tables. */
function useVerifiedCertificate(code: string | undefined): { loaded: boolean; cert: Verified | null } {
  const remote = store.backend.kind === 'supabase'
  const certs = useTable('certificates')
  const profiles = useTable('profiles')
  const localLoaded = useLoaded('certificates', 'profiles')
  const [res, setRes] = useState<{ code: string; cert: Verified | null } | null>(null)
  useEffect(() => {
    if (!remote || !code) return
    let live = true
    rpc<Verified[]>('verify_certificate', { p_code: code })
      .then((rows) => live && setRes({ code, cert: rows?.[0] ?? null }))
      .catch(() => live && setRes({ code, cert: null }))
    return () => {
      live = false
    }
  }, [remote, code])
  if (remote) return res && res.code === code ? { loaded: true, cert: res.cert } : { loaded: false, cert: null }
  const c = code ? certs.find((x) => x.code.toUpperCase() === code.toUpperCase()) : undefined
  if (!c) return { loaded: localLoaded, cert: null }
  const holder = profiles.find((p) => p.id === c.user_id)
  return { loaded: localLoaded, cert: { ...c, holder_name: holder ? holder.full_name || '@' + holder.nickname : null } }
}

export default function VerifyCertificate() {
  const { code } = useParams()
  const { t, lang } = useLang()
  const navigate = useNavigate()
  const { loaded, cert } = useVerifiedCertificate(code)
  const [q, setQ] = useState(code || '')
  const kindL = { project: t('Бичил төсөл', 'Micro-project'), seminar: t('Семинар', 'Seminar'), absd: t('АБСД / дадлага', 'Work-based learning') }

  return (
    <div className="mx-auto max-w-xl py-6">
      <h1 className="font-display text-[34px] leading-tight text-ink">{t('Гэрчилгээ шалгах', 'Verify a certificate')}</h1>
      <p className="mt-2 text-[15px] text-muted">{t('Гэрчилгээн дээрх кодыг оруулна уу.', 'Enter the code printed on the certificate.')}</p>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (q.trim()) navigate(`/verify/${encodeURIComponent(q.trim().toUpperCase())}`)
        }}
      >
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="AB12CD34EF" aria-label={t('Гэрчилгээний код', 'Certificate code')} className="font-mono uppercase" />
        <Button type="submit">
          <Search aria-hidden /> {t('Шалгах', 'Verify')}
        </Button>
      </form>

      {code ? (
        !loaded ? (
          <Loading />
        ) : cert ? (
          <div className="mt-8 overflow-hidden rounded-panel border border-[#c4e5d2] bg-white shadow-soft">
            <div className="flex items-center gap-3 bg-leaf-bg px-5 py-3 text-leaf">
              <ShieldCheck className="size-5" aria-hidden />
              <p className="text-[14px] font-semibold">{t('Хүчинтэй гэрчилгээ', 'Valid certificate')}</p>
            </div>
            <dl className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="text-[12px] text-muted">{t('Гэрчилгээ', 'Certificate')}</dt>
                <dd className="mt-0.5 flex items-start gap-2 text-[18px] font-semibold text-ink">
                  <Award className="mt-1 size-5 shrink-0 text-brand" aria-hidden /> {cert.title}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">{t('Эзэмшигч', 'Holder')}</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-ink">{cert.holder_name || t('Устгагдсан хэрэглэгч', 'Deleted user')}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">{t('Төрөл', 'Type')}</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-ink">{kindL[cert.kind]}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">{t('Олгосон', 'Issued by')}</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-ink">{cert.issuer}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-muted">{t('Огноо', 'Date')}</dt>
                <dd className="mt-0.5 text-[15px] font-medium text-ink">{fmtDate(cert.issued_at, lang)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[12px] text-muted">{t('Код', 'Code')}</dt>
                <dd className="mt-0.5 font-mono text-[15px] text-ink">{cert.code}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="mt-8 flex items-start gap-3 rounded-panel border border-[#f7c6cf] bg-must-bg p-5 text-must">
            <CircleExclamationPoint className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="text-[14.5px]">{t('Ийм кодтой гэрчилгээ олдсонгүй. Кодоо шалгаад дахин оролдоно уу.', 'No certificate has this code. Check the code and try again.')}</p>
          </div>
        )
      ) : null}
    </div>
  )
}
