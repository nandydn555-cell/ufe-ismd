import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Droplets, LogIn, MapPin } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { relative } from '@/lib/time'
import { useAuth } from '@/data/auth'
import { useLoaded, useTable } from '@/data/store'
import { lastWatered, plantHealth, waterPlant } from '@/data/actions/green'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button, ButtonLink } from '@/components/ui/button'
import { Badge, Empty, Loading, Progress } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { PlantArt } from '@/components/green/PlantArt'

/* The page a plant's QR sticker opens. The owner checks in here; anyone
   else sees whose plant it is (nickname only) and how it is doing. */

export default function PlantQR() {
  const { code } = useParams()
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const actor = useActor()
  const { run } = useToast()
  const plants = useTable('plants')
  const logs = useTable('watering_logs')
  const pmap = useProfileMap()
  const loaded = useLoaded('plants', 'watering_logs')
  const [done, setDone] = useState<{ points: number; streak: number } | null>(null)
  if (!loaded) return <Loading />
  const p = plants.find((x) => x.code === code)
  if (!p) return <Empty title={t('Ургамал олдсонгүй', 'Plant not found')}>{t('QR код буруу эсвэл ургамал бүртгэлээс хасагдсан байна.', 'The QR code is wrong or the plant was removed.')}</Empty>
  const h = plantHealth(p.id, logs)
  const last = lastWatered(p.id, logs)
  const owner = p.owner_id ? pmap.get(p.owner_id) : undefined
  const mine = !!userId && p.owner_id === userId
  const stateL = { healthy: t('Эрүүл', 'Healthy'), thirsty: t('Ус хүсэж байна', 'Thirsty'), neglected: t('Анхаарал хэрэгтэй', 'Needs care') }

  return (
    <div className="mx-auto max-w-md py-4 text-center">
      <PlantArt variant={p.variant} state={h.state} className="mx-auto h-52 w-auto" title={p.name} />
      <h1 className="mt-2 font-display text-[34px] text-ink">{p.name}</h1>
      <p className="text-[14px] text-muted">{p.species}</p>
      <p className="mt-1 inline-flex items-center gap-1 text-[13px] text-muted">
        <MapPin className="size-3.5" aria-hidden /> {p.location} · {p.code}
      </p>
      <div className="mx-auto mt-5 max-w-xs text-left">
        <div className="mb-1 flex justify-between text-[12.5px]">
          <span className="font-semibold text-ink-2">{stateL[h.state]}</span>
          <span className="text-muted">{last ? t('Сүүлд: ', 'Last: ') + relative(last, lang) : t('Check-in хийгдээгүй', 'No check-ins yet')}</span>
        </div>
        <Progress value={h.level * 100} tone={h.state === 'healthy' ? 'leaf' : h.state === 'thirsty' ? 'warn' : 'must'} />
      </div>
      <p className="mt-4 text-[13.5px] text-ink-2">
        {p.status === 'available' ? t('Энэ ургамал эзэнгүй байна.', 'This plant has no owner yet.') : p.status === 'taken_home' ? t('Төгсөгч гэртээ авч явсан.', 'Taken home by a graduate.') : <>{t('Асрагч', 'Cared for by')} <b>@{owner?.nickname || '—'}</b></>}
      </p>
      {p.is_demo ? <Badge tone="demo" className="mt-2">{t('Жишээ ургамал', 'Sample plant')}</Badge> : null}

      <div className="mt-6">
        {!userId ? (
          <ButtonLink to={`/login?next=${encodeURIComponent('/plant/' + p.code)}`} size="lg">
            <LogIn aria-hidden /> {t('Нэвтэрч check-in хийх', 'Sign in to check in')}
          </ButtonLink>
        ) : mine && p.status === 'owned' ? (
          done ? (
            <div className="rounded-panel border border-[#c4e5d2] bg-leaf-bg p-4 text-leaf">
              <p className="text-[16px] font-semibold">+{done.points} {t('оноо', 'points')} 🌱</p>
              <p className="text-[13px]">{t(`Дараалсан ${done.streak} дахь check-in`, `Check-in streak: ${done.streak}`)}</p>
            </div>
          ) : (
            <Button
              size="lg"
              variant="leaf"
              onClick={async () => {
                if (!actor) return
                const r = await run(() => waterPlant(actor, p, 'qr', code), t('Check-in амжилттай', 'Checked in'))
                if (r) setDone(r)
              }}
            >
              <Droplets aria-hidden /> {t('Усалсан — check-in', 'Watered — check in')}
            </Button>
          )
        ) : p.status === 'available' ? (
          <ButtonLink to="/app/green" variant="secondary">{t('Ногоон найз руу очих', 'Open Green Friend')}</ButtonLink>
        ) : (
          <p className="text-[13px] text-muted">{t('Зөвхөн эзэн нь check-in хийнэ.', 'Only the owner can check in.')}</p>
        )}
      </div>
      <Link to="/" className="mt-8 inline-block text-[13px] font-semibold text-muted hover:text-ink">ISMD Student Hub</Link>
    </div>
  )
}
