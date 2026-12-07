import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import QRCode from 'qrcode'
import { Droplets, Gift, Leaf, MapPin, Plus, Printer, QrCode, Repeat, Sprout, Trophy, UserPlus } from 'lucide-react'
import type { Plant } from '@/types/db'
import { useLang } from '@/lib/i18n'
import { fmtDateTime, relative } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { adoptPlant, addPlant, assignRandomPlant, CHECKIN_COOLDOWN_H, graduatePlant, lastWatered, plantHealth, transferPlant, userPoints, waterPlant } from '@/data/actions/green'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Progress, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { PlantArt } from '@/components/green/PlantArt'

/* Green Friend — Ногоон найз. Each student cares for one real plant in the
   department; the QR sticker on its pot is the check-in. */

type Tab = 'mine' | 'board' | 'manage'

export default function Green() {
  const { t } = useLang()
  const { has } = useAuth()
  const [params, setParams] = useSearchParams()
  const isStudent = has('student')
  const isAdminRole = has('admin')
  const tab = (params.get('tab') as Tab) || (isStudent ? 'mine' : 'manage')
  const tabs = [
    ...(isStudent ? [{ value: 'mine' as Tab, label: t('Миний ургамал', 'My plant') }] : []),
    { value: 'board' as Tab, label: t('Тэргүүлэгчид', 'Leaderboard') },
    ...(isAdminRole ? [{ value: 'manage' as Tab, label: t('Удирдах', 'Manage') }] : []),
  ]
  return (
    <div>
      <PageHeader
        title={t('Ногоон найз', 'Green Friend')}
        description={t('Тэнхимийн ургамал бүр нэг асрагчтай. Ургамлынхаа варан дээрх QR-ийг уншуулж check-in хийж, оноо цуглуулаарай.', 'Every plant in the department has one carer. Scan the QR on the pot to check in and earn points.')}
      />
      <Tabs className="mb-5" tabs={tabs} value={tab} onChange={(v) => setParams(v === tabs[0].value ? {} : { tab: v }, { replace: true })} />
      {tab === 'mine' && isStudent ? <MyPlant /> : null}
      {tab === 'board' ? <Leaderboard /> : null}
      {tab === 'manage' && isAdminRole ? <Manage /> : null}
    </div>
  )
}

function stateLabel(s: 'healthy' | 'thirsty' | 'neglected', t: (a: string, b: string) => string) {
  return s === 'healthy' ? t('Эрүүл', 'Healthy') : s === 'thirsty' ? t('Ус хүсэж байна', 'Thirsty') : t('Анхаарал хэрэгтэй', 'Needs care')
}

function MyPlant() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const plants = useTable('plants')
  const logs = useTable('watering_logs')
  const pmap = useProfileMap()
  const [code, setCode] = useState('')
  const [transfer, setTransfer] = useState(false)
  const [grad, setGrad] = useState(false)
  const [last, setLast] = useState<{ points: number; streak: number } | null>(null)
  const plant = plants.find((p) => p.owner_id === actor.id && p.status === 'owned')
  const taken = plants.filter((p) => p.owner_id === actor.id && p.status === 'taken_home')
  const available = plants.filter((p) => p.status === 'available')
  const points = userPoints(actor.id, logs)
  const myLogs = logs.filter((l) => l.user_id === actor.id).sort((a, b) => b.created_at.localeCompare(a.created_at))

  if (!plant) {
    return (
      <div>
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="text-[15px] font-semibold text-ink">{t('Танд одоогоор ургамал алга', 'You do not have a plant yet')}</p>
            <p className="text-[13.5px] text-muted">{t('Доорх жагсаалтаас сонгох эсвэл санамсаргүйгээр оноолгоорой.', 'Pick one below, or let us assign one at random.')}</p>
          </div>
          <Button variant="leaf" disabled={!available.length} onClick={() => void run(async () => { const p = await assignRandomPlant(actor); return p }, t('Ургамал оноогдлоо 🌱', 'Plant assigned 🌱'))}>
            <Gift aria-hidden /> {t('Санамсаргүй оноох', 'Assign me one')}
          </Button>
        </Card>
        {!available.length ? (
          <Empty icon={<Sprout />} title={t('Чөлөөтэй ургамал алга', 'No free plants')}>{t('Админ шинэ ургамал нэмэхэд мэдэгдэл очно.', 'You will be notified when the admin adds plants.')}</Empty>
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {available.map((p) => (
              <li key={p.id}>
                <Card className="flex h-full flex-col items-center p-4 text-center">
                  <PlantArt variant={p.variant} state="healthy" className="h-28 w-auto" title={p.name} />
                  <p className="mt-2 text-[14.5px] font-semibold text-ink">{p.name}</p>
                  <p className="text-[12.5px] text-muted">{p.species}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[12px] text-muted"><MapPin className="size-3" aria-hidden /> {p.location}</p>
                  <Button size="sm" variant="secondary" className="mt-3" onClick={() => void run(() => adoptPlant(actor, p.id), t(`${p.name} одоо таных 🌱`, `${p.name} is yours 🌱`))}>
                    {t('Асрах', 'Adopt')}
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {taken.length ? <p className="mt-6 text-[13px] text-muted">{t('Гэртээ авч явсан', 'Taken home')}: {taken.map((p) => p.name).join(', ')}</p> : null}
      </div>
    )
  }

  const h = plantHealth(plant.id, logs)
  const lw = lastWatered(plant.id, logs)
  const hoursSince = lw ? (Date.now() - new Date(lw).getTime()) / 3600000 : Infinity
  const ready = hoursSince >= CHECKIN_COOLDOWN_H
  const history = logs.filter((l) => l.plant_id === plant.id).sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="overflow-hidden">
        <div className="grid items-center gap-6 bg-gradient-to-b from-leaf-bg to-white p-6 md:grid-cols-[220px_1fr] md:p-8">
          <PlantArt variant={plant.variant} state={h.state} className="mx-auto h-56 w-auto" title={plant.name} />
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={h.state === 'healthy' ? 'leaf' : h.state === 'thirsty' ? 'warn' : 'must'}>{stateLabel(h.state, t)}</Badge>
              <Badge>{plant.code}</Badge>
              {plant.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
            </div>
            <h2 className="mt-3 font-display text-[34px] leading-tight text-ink">{plant.name}</h2>
            <p className="text-[14px] text-muted">{plant.species}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-[13.5px] text-ink-2"><MapPin className="size-4" aria-hidden /> {plant.location}</p>
            <div className="mt-4 max-w-sm">
              <Progress value={h.level * 100} tone={h.state === 'healthy' ? 'leaf' : h.state === 'thirsty' ? 'warn' : 'must'} />
              <p className="mt-1.5 text-[12.5px] text-muted">{lw ? t('Сүүлд усалсан: ', 'Last watered: ') + relative(lw, lang) : t('Одоогоор check-in хийгдээгүй', 'No check-ins yet')}</p>
            </div>
          </div>
        </div>
        <div className="grid gap-4 border-t border-line p-6 md:grid-cols-2">
          <div>
            <p className="flex items-center gap-2 text-[14px] font-semibold text-ink"><QrCode className="size-4 text-brand" aria-hidden /> {t('QR-ээр check-in', 'Check in by QR')}</p>
            <p className="mt-1 text-[13px] text-muted">{t('Утасныхаа камераар варан дээрх QR-ийг уншуулна. Эсвэл доор кодыг бичнэ (+2 оноо).', 'Scan the pot’s QR with your phone camera, or type the code below (+2 points).')}</p>
            <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { const r = await waterPlant(actor, plant, 'qr', code.trim().toUpperCase()); setLast(r); setCode('') }, t('Check-in амжилттай', 'Checked in')) }}>
              <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="PL-101" className="font-mono uppercase" aria-label={t('Ургамлын код', 'Plant code')} />
              <Button type="submit" variant="leaf" disabled={!code.trim() || !ready}>{t('Илгээх', 'Check in')}</Button>
            </form>
          </div>
          <div>
            <p className="flex items-center gap-2 text-[14px] font-semibold text-ink"><Droplets className="size-4 text-brand" aria-hidden /> {t('Энгийн check-in', 'Quick check-in')}</p>
            <p className="mt-1 text-[13px] text-muted">{ready ? t('Ургамлаа усалсан бол тэмдэглээрэй.', 'Watered it? Log it here.') : t(`Дараагийн check-in ${Math.ceil(CHECKIN_COOLDOWN_H - hoursSince)} цагийн дараа. Хэт их ус ургамалд хортой.`, `Next check-in in ${Math.ceil(CHECKIN_COOLDOWN_H - hoursSince)}h. Over-watering harms plants.`)}</p>
            <Button className="mt-3" variant="secondary" disabled={!ready} onClick={() => void run(async () => { const r = await waterPlant(actor, plant, 'button'); setLast(r) }, t('Check-in амжилттай', 'Checked in'))}>
              <Droplets aria-hidden /> {t('Усаллаа', 'I watered it')}
            </Button>
          </div>
          {last ? <p className="rounded-item bg-leaf-bg px-3 py-2 text-[13.5px] font-semibold text-leaf md:col-span-2">+{last.points} {t('оноо', 'points')} · {t(`${last.streak} дараалсан check-in`, `streak ${last.streak}`)} 🌱</p> : null}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line px-6 py-4">
          <Button size="sm" variant="ghost" onClick={() => setTransfer(true)}><Repeat aria-hidden /> {t('Өөр оюутанд шилжүүлэх', 'Hand over to a student')}</Button>
          <Button size="sm" variant="ghost" onClick={() => setGrad(true)}><Leaf aria-hidden /> {t('Төгсөлт: авч явах / үлдээх', 'Graduating: take home / leave')}</Button>
          <Link to={`/plant/${plant.code}`} className="ml-auto inline-flex h-8 items-center text-[13px] font-semibold text-brand">{t('QR хуудас', 'QR page')}</Link>
        </div>
      </Card>

      <aside className="grid content-start gap-6">
        <Card className="p-5">
          <p className="text-[12.5px] text-muted">{t('Миний оноо', 'My points')}</p>
          <p className="font-display text-[44px] leading-none text-ink tabular-nums">{points}</p>
          <p className="mt-2 text-[12.5px] text-muted">{t(`Нийт ${myLogs.length} check-in`, `${myLogs.length} check-ins in total`)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-[14px] font-semibold text-ink">{t('Түүх', 'History')}</p>
          {history.length ? (
            <ul className="mt-2 grid gap-1.5 text-[13px]">
              {history.slice(0, 8).map((l) => (
                <li key={l.id} className="flex justify-between gap-2 text-ink-2">
                  <span>@{pmap.get(l.user_id)?.nickname} · {l.via === 'qr' ? 'QR' : t('товч', 'button')}</span>
                  <span className="text-muted">{fmtDateTime(l.created_at, lang)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13px] text-muted">{t('Check-in алга.', 'No check-ins yet.')}</p>
          )}
        </Card>
      </aside>

      {transfer ? <TransferDialog plant={plant} onClose={() => setTransfer(false)} /> : null}
      {grad ? (
        <Dialog
          open
          onClose={() => setGrad(false)}
          title={t('Төгсөлтийн шийдвэр', 'Graduation')}
          description={t('Ургамлаа гэртээ авч явах эсвэл дараагийн оюутанд үлдээх боломжтой.', 'Take your plant home, or leave it for the next student.')}
          footer={
            <>
              <Button variant="secondary" onClick={() => void run(() => graduatePlant(actor, plant, 'release'), t('Ургамал дараагийн оюутанд үлдлээ', 'Left for the next student')).then(() => setGrad(false))}>{t('Үлдээх', 'Leave it')}</Button>
              <Button variant="leaf" onClick={() => void run(() => graduatePlant(actor, plant, 'take_home'), t('Баяр хүргэе! Ургамлаа аваад яваарай 🌱', 'Congratulations! Take it home 🌱')).then(() => setGrad(false))}>{t('Гэртээ авч явах', 'Take it home')}</Button>
            </>
          }
        />
      ) : null}
    </div>
  )
}

function TransferDialog({ plant, onClose, admin }: { plant: Plant; onClose: () => void; admin?: boolean }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const roles = useTable('user_roles')
  const plants = useTable('plants')
  const pmap = useProfileMap()
  const [q, setQ] = useState('')
  const [to, setTo] = useState('')
  const [reason, setReason] = useState<'transferred' | 'inherited'>('transferred')
  const students = useMemo(() => {
    const ids = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
    const busy = new Set(plants.filter((p) => p.status === 'owned').map((p) => p.owner_id))
    return [...pmap.values()].filter((p) => ids.has(p.id) && !busy.has(p.id) && p.id !== plant.owner_id && p.status === 'active')
  }, [roles, plants, pmap, plant.owner_id])
  const matches = q.trim() ? students.filter((p) => p.nickname.toLowerCase().includes(q.trim().toLowerCase().replace(/^@/, ''))).slice(0, 6) : []
  return (
    <Dialog
      open
      onClose={onClose}
      title={admin ? t('Ургамал оноох', 'Assign plant') : t('Ургамал шилжүүлэх', 'Hand over plant')}
      description={plant.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button
            disabled={!to}
            onClick={async () => {
              const ok = await run(async () => {
                if (admin && plant.status === 'available') await adoptPlant(actor, plant.id, 'assigned', to)
                else await transferPlant(actor, plant, to, reason)
                return true
              }, t('Амжилттай', 'Done'))
              if (ok) onClose()
            }}
          >
            {t('Батлах', 'Confirm')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Input value={q} onChange={(e) => { setQ(e.target.value); setTo('') }} placeholder={t('Оюутны nickname…', 'Student nickname…')} aria-label={t('Оюутан хайх', 'Find student')} />
        {matches.length ? (
          <ul className="grid gap-1">
            {matches.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => { setTo(p.id); setQ('@' + p.nickname) }} aria-pressed={to === p.id} className={cn('w-full rounded-item px-3 py-2 text-left text-[13.5px]', to === p.id ? 'bg-sky font-semibold text-royal' : 'hover:bg-canvas')}>
                  @{p.nickname} <span className="text-muted">· {p.year}-р курс</span>
                </button>
              </li>
            ))}
          </ul>
        ) : q.trim() && !to ? (
          <p className="text-[13px] text-muted">{t('Ургамалгүй оюутан олдсонгүй.', 'No student without a plant matches.')}</p>
        ) : null}
        {!(admin && plant.status === 'available') ? (
          <Select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} aria-label={t('Шалтгаан', 'Reason')}>
            <option value="transferred">{t('Шилжүүлэх (жишээ нь, гадаад солилцоонд явна)', 'Hand over (e.g. going on exchange)')}</option>
            <option value="inherited">{t('Өвлүүлэх (төгсөж байна)', 'Pass on (graduating)')}</option>
          </Select>
        ) : null}
      </div>
    </Dialog>
  )
}

function Leaderboard() {
  const { t } = useLang()
  const { userId } = useAuth()
  const logs = useTable('watering_logs')
  const plants = useTable('plants')
  const pmap = useProfileMap()
  const rows = useMemo(() => {
    const m = new Map<string, number>()
    for (const l of logs) m.set(l.user_id, (m.get(l.user_id) || 0) + l.points)
    return [...m.entries()].map(([id, pts]) => ({ id, pts, p: pmap.get(id) })).filter((r) => r.p).sort((a, b) => b.pts - a.pts)
  }, [logs, pmap])
  const healthy = plants.filter((p) => p.status === 'owned' && plantHealth(p.id, logs).state === 'healthy').length
  const owned = plants.filter((p) => p.status === 'owned').length
  const myRank = rows.findIndex((r) => r.id === userId)
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <Card>
        {!rows.length ? (
          <Empty icon={<Trophy />} title={t('Оноо цуглуулсан хүн алга', 'No points yet')} />
        ) : (
          <ol className="divide-y divide-line">
            {rows.slice(0, 20).map((r, i) => (
              <li key={r.id} className={cn('flex items-center gap-3 px-5 py-3', r.id === userId && 'bg-sky/50')}>
                <span className={cn('w-7 text-center font-display text-[18px] tabular-nums', i < 3 ? 'text-[#c98a12]' : 'text-muted')}>{i + 1}</span>
                <span className="flex-1 text-[14px] font-semibold text-ink">@{r.p!.nickname}{r.p!.is_demo ? <Badge tone="demo" className="ml-2">{t('Жишээ', 'Sample')}</Badge> : null}</span>
                <span className="font-semibold tabular-nums text-leaf">{r.pts}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
      <aside className="grid content-start gap-4">
        <Card className="p-5">
          <p className="text-[12.5px] text-muted">{t('Эрүүл ургамал', 'Healthy plants')}</p>
          <p className="font-display text-[40px] leading-none text-ink tabular-nums">{healthy}<span className="text-[18px] text-muted">/{owned}</span></p>
        </Card>
        {myRank >= 0 ? (
          <Card className="p-5">
            <p className="text-[12.5px] text-muted">{t('Миний байр', 'My rank')}</p>
            <p className="font-display text-[40px] leading-none text-ink">#{myRank + 1}</p>
          </Card>
        ) : null}
        <p className="text-[12px] leading-5 text-muted">{t(`Дүрэм: нэг ургамалд ${CHECKIN_COOLDOWN_H} цагт нэг удаа, өдөрт хамгийн ихдээ 3 оноотой check-in. Зөвхөн nickname харагдана.`, `Rules: one check-in per plant every ${CHECKIN_COOLDOWN_H}h, at most 3 rewarded per day. Only nicknames are shown.`)}</p>
      </aside>
    </div>
  )
}

function Manage() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const plants = useTable('plants')
  const logs = useTable('watering_logs')
  const pmap = useProfileMap()
  const [add, setAdd] = useState(false)
  const [assign, setAssign] = useState<Plant | null>(null)
  const [f, setF] = useState({ name: '', species: '', location: '' })
  const printQr = async () => {
    const list = plants.filter((p) => p.status !== 'taken_home')
    const imgs = await Promise.all(list.map(async (p) => ({ p, src: await QRCode.toDataURL(`${location.origin}/plant/${p.code}`, { margin: 1, width: 240 }) })))
    const w = window.open('', '_blank')
    if (!w) return
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>ISMD Green Friend QR</title><style>body{font-family:system-ui,sans-serif;margin:16px}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.c{border:1px dashed #94a3b8;border-radius:12px;padding:12px;text-align:center;break-inside:avoid}.c img{width:150px;height:150px}.n{font-weight:700;font-size:15px;margin-top:6px}.s{font-size:12px;color:#475569}</style></head><body><div class="g">${imgs.map(({ p, src }) => `<div class="c"><img src="${src}" alt=""><div class="n">${esc(p.name)} · ${esc(p.code)}</div><div class="s">${esc(p.location)} — ISMD Ногоон найз</div></div>`).join('')}</div><script>window.onload=()=>window.print()<\/script></body></html>`)
    w.document.close()
  }
  const sorted = [...plants].sort((a, b) => a.code.localeCompare(b.code))
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={() => setAdd(true)}><Plus aria-hidden /> {t('Ургамал нэмэх', 'Add plant')}</Button>
        <Button variant="secondary" onClick={() => void printQr()} disabled={!plants.length}><Printer aria-hidden /> {t('QR хэвлэх', 'Print QR stickers')}</Button>
      </div>
      <div className="overflow-x-auto rounded-panel border border-line bg-white shadow-soft">
        <table className="w-full min-w-[720px] text-left text-[13.5px]">
          <thead className="border-b border-line bg-canvas text-[12px] font-semibold text-muted">
            <tr>
              <th className="px-4 py-2.5">{t('Код', 'Code')}</th>
              <th className="px-4 py-2.5">{t('Ургамал', 'Plant')}</th>
              <th className="px-4 py-2.5">{t('Байршил', 'Location')}</th>
              <th className="px-4 py-2.5">{t('Асрагч', 'Carer')}</th>
              <th className="px-4 py-2.5">{t('Төлөв', 'Health')}</th>
              <th className="px-4 py-2.5">{t('Сүүлд', 'Last')}</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sorted.map((p) => {
              const h = plantHealth(p.id, logs)
              const lw = lastWatered(p.id, logs)
              return (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-mono text-[12.5px]">{p.code}</td>
                  <td className="px-4 py-2.5"><span className="font-medium text-ink">{p.name}</span> <span className="text-muted">· {p.species}</span></td>
                  <td className="px-4 py-2.5 text-ink-2">{p.location}</td>
                  <td className="px-4 py-2.5 text-ink-2">{p.owner_id ? '@' + (pmap.get(p.owner_id)?.nickname || '—') : <span className="text-muted">{p.status === 'available' ? t('Эзэнгүй', 'Free') : '—'}</span>}{p.status === 'taken_home' ? <Badge className="ml-1">{t('Авч явсан', 'Taken home')}</Badge> : null}</td>
                  <td className="px-4 py-2.5">{p.status === 'owned' ? <Badge tone={h.state === 'healthy' ? 'leaf' : h.state === 'thirsty' ? 'warn' : 'must'}>{stateLabel(h.state, t)}</Badge> : null}</td>
                  <td className="px-4 py-2.5 text-muted">{lw ? relative(lw, lang) : '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {p.status !== 'taken_home' ? (
                      <Button size="sm" variant="ghost" onClick={() => setAssign(p)}>
                        <UserPlus aria-hidden /> {p.status === 'available' ? t('Оноох', 'Assign') : t('Шилжүүлэх', 'Reassign')}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {add ? (
        <Dialog
          open
          onClose={() => setAdd(false)}
          title={t('Шинэ ургамал', 'New plant')}
          footer={
            <>
              <Button variant="secondary" onClick={() => setAdd(false)}>{t('Болих', 'Cancel')}</Button>
              <Button disabled={!f.name.trim() || !f.location.trim()} onClick={async () => { const ok = await run(async () => { await addPlant(actor, f); return true }, t('Нэмэгдлээ', 'Added')); if (ok) { setAdd(false); setF({ name: '', species: '', location: '' }) } }}>{t('Нэмэх', 'Add')}</Button>
            </>
          }
        >
          <div className="grid gap-3">
            <Field label={t('Нэр', 'Name')} required>{(id) => <Input id={id} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={t('Ногоонбаатар', 'Greenie')} />}</Field>
            <Field label={t('Төрөл зүйл', 'Species')}>{(id) => <Input id={id} value={f.species} onChange={(e) => setF({ ...f, species: e.target.value })} placeholder="Monstera" />}</Field>
            <Field label={t('Байршил', 'Location')} required>{(id) => <Input id={id} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder={t('3-р давхар, 305 тоот', '3rd floor, room 305')} />}</Field>
          </div>
        </Dialog>
      ) : null}
      {assign ? <TransferDialog plant={assign} admin onClose={() => setAssign(null)} /> : null}
    </div>
  )
}
