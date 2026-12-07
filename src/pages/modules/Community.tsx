import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ArrowBigUp, MessageSquare, MessagesSquare, Plus, Search, Users } from 'lucide-react'
import type { CommunityCategory, Post } from '@/types/db'
import { COMM_L, pickL, SKILLS, useLang } from '@/lib/i18n'
import { relative } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { createPost, toggleUpvote, updatePost, type PostInput } from '@/data/actions/community'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { ChipSelect, Field, Input, Select, Switch, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { CharacterBust } from '@/components/character/CharacterRenderer'
import { FilePicker, LoginPrompt, useBase } from '../shared'

export const CATS: CommunityCategory[] = ['general', 'ask', 'coding', 'team', 'showcase', 'career', 'internship', 'whitehats', 'fun', 'life']

export default function Community() {
  const { t, lang } = useLang()
  const base = useBase()
  const { userId } = useAuth()
  const posts = useTable('posts')
  const comments = useTable('comments')
  const reactions = useTable('reactions')
  const teamReqs = useTable('team_requests')
  const pmap = useProfileMap()
  const { run } = useToast()
  const actor = useActor()
  const [cat, setCat] = useState<CommunityCategory | ''>('')
  const [sort, setSort] = useState<'new' | 'top' | 'open'>('new')
  const [q, setQ] = useState('')
  const [compose, setCompose] = useState(false)
  const signedIn = !!userId && base === '/app'

  const votes = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of reactions) if (r.target_kind === 'post') m.set(r.target_id, (m.get(r.target_id) || 0) + 1)
    return m
  }, [reactions])
  const mine = useMemo(() => new Set(reactions.filter((r) => r.user_id === userId && r.target_kind === 'post').map((r) => r.target_id)), [reactions, userId])
  const ccount = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of comments) if (!c.hidden) m.set(c.post_id, (m.get(c.post_id) || 0) + 1)
    return m
  }, [comments])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return posts
      .filter((p) => !p.hidden && (!cat || p.category === cat) && (!s || [p.title, p.body, p.tags.join(' ')].join(' ').toLowerCase().includes(s)))
      .filter((p) => (sort === 'open' ? !ccount.get(p.id) && p.category !== 'fun' : true))
      .sort((a, b) => (sort === 'top' ? (votes.get(b.id) || 0) - (votes.get(a.id) || 0) : 0) || b.created_at.localeCompare(a.created_at))
  }, [posts, cat, q, sort, votes, ccount])

  return (
    <div>
      <PageHeader
        title="Community"
        description={t('ISMD-ийн оюутнуудын хэлэлцүүлэг: асуулт, кодын тусламж, баг хайх, төслийн үзэсгэлэн, дадлагын туршлага.', 'Student discussions: questions, code help, team finder, project showcases and internship stories.')}
        actions={
          signedIn ? (
            <Button onClick={() => setCompose(true)}>
              <Plus aria-hidden /> {t('Нийтлэл бичих', 'New post')}
            </Button>
          ) : null
        }
      />
      {!signedIn ? <LoginPrompt text={t('Нийтлэл бичих, санал өгөх, багт нэгдэхийн тулд нэвтэрнэ үү.', 'Sign in to post, vote and join teams.')} /> : null}

      <div className="mt-4 grid gap-6 lg:grid-cols-[200px_1fr]">
        <nav aria-label={t('Ангилал', 'Categories')} className="rail -mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:block lg:overflow-visible lg:px-0">
          {[{ v: '' as const, l: t('Бүгд', 'All') }, ...CATS.map((c) => ({ v: c, l: pickL(COMM_L, c, lang) }))].map((c) => (
            <button
              key={c.v || 'all'}
              type="button"
              aria-pressed={cat === c.v}
              onClick={() => setCat(c.v)}
              className={cn('flex h-9 shrink-0 items-center rounded-item px-3 text-left text-[13.5px] font-medium lg:w-full', cat === c.v ? 'bg-navy text-white' : 'text-ink-2 hover:bg-white')}
            >
              {c.l}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input className="pl-9" placeholder={t('Хайх…', 'Search…')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Хэлэлцүүлэг хайх', 'Search posts')} />
            </div>
            <Select value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'top' | 'open')} aria-label={t('Эрэмбэ', 'Sort')}>
              <option value="new">{t('Шинэ', 'Newest')}</option>
              <option value="top">{t('Их санал авсан', 'Top voted')}</option>
              <option value="open">{t('Хариулаагүй', 'Unanswered')}</option>
            </Select>
          </div>
          {!list.length ? (
            <Empty icon={<MessagesSquare />} title={t('Нийтлэл алга', 'No posts here yet')} action={signedIn ? <Button onClick={() => setCompose(true)}>{t('Анхныхыг нь бичих', 'Write the first one')}</Button> : undefined} />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white shadow-soft">
              {list.map((p) => {
                const a = pmap.get(p.author_id)
                const accepted = teamReqs.filter((r) => r.post_id === p.id && r.status === 'accepted').length
                return (
                  <li key={p.id} className="flex gap-3 px-3 py-3.5 md:px-4">
                    <div className="flex w-11 shrink-0 flex-col items-center">
                      <button
                        type="button"
                        disabled={!signedIn}
                        aria-pressed={mine.has(p.id)}
                        aria-label={t('Санал өгөх', 'Upvote')}
                        onClick={() => actor && void run(() => toggleUpvote(actor, 'post', p.id))}
                        className={cn('grid size-8 place-items-center rounded-chip transition-colors disabled:cursor-default', mine.has(p.id) ? 'bg-brand text-white' : 'text-muted hover:bg-sky hover:text-brand')}
                      >
                        <ArrowBigUp className="size-5" />
                      </button>
                      <span className="text-[13px] font-bold tabular-nums text-ink">{votes.get(p.id) || 0}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
                        <CharacterBust config={a?.character} className="size-5" />
                        <span className="font-semibold text-ink-2">@{a?.nickname || '—'}</span>
                        <span>· {relative(p.created_at, lang)}</span>
                        <Badge className="ml-1">{pickL(COMM_L, p.category, lang)}</Badge>
                        {p.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                      </div>
                      <Link to={`${base}/community/${p.id}`} className="mt-1 block text-[15.5px] font-semibold leading-6 text-ink hover:text-brand">
                        {p.title}
                      </Link>
                      <p className="mt-0.5 line-clamp-2 text-[13.5px] leading-6 text-muted">{p.body}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {p.category === 'team' ? (
                          <Badge tone={p.team_open ? 'leaf' : 'neutral'}>
                            <Users aria-hidden /> {p.team_open ? t('Гишүүн хайж байна', 'Looking for members') : t('Баг бүрдсэн', 'Team complete')} · {accepted + 1}/{p.team_size || '?'}
                          </Badge>
                        ) : null}
                        {(p.category === 'team' ? p.team_skills : p.tags).slice(0, 4).map((x) => (
                          <span key={x} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">#{x}</span>
                        ))}
                        <span className="ml-auto inline-flex items-center gap-1 text-[12px] text-muted">
                          <MessageSquare className="size-3.5" aria-hidden /> {ccount.get(p.id) || 0}
                        </span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
      {compose ? <PostEditor onClose={() => setCompose(false)} defaultCategory={cat || 'general'} /> : null}
    </div>
  )
}

export function PostEditor({ onClose, initial, defaultCategory = 'general' }: { onClose: () => void; initial?: Post; defaultCategory?: CommunityCategory }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [f, setF] = useState<PostInput>(() => ({
    category: initial?.category ?? defaultCategory,
    title: initial?.title ?? '',
    body: initial?.body ?? '',
    code: initial?.code ?? '',
    code_lang: initial?.code_lang ?? 'python',
    tags: initial?.tags ?? [],
    attachments: initial?.attachments ?? [],
    team_skills: initial?.team_skills ?? [],
    team_size: initial?.team_size ?? 4,
    team_open: initial?.team_open ?? true,
  }))
  const [tags, setTags] = useState(f.tags.join(', '))
  const [showCode, setShowCode] = useState(!!f.code)
  const submit = () =>
    run(async () => {
      const input = { ...f, tags: tags.split(',').map((x) => x.trim().replace(/^#/, '')).filter(Boolean).slice(0, 6), code: showCode ? f.code : '' }
      if (initial) await updatePost(actor, initial.id, input)
      else await createPost(actor, input)
      onClose()
    }, initial ? t('Шинэчлэгдлээ', 'Updated') : t('Нийтлэгдлээ', 'Posted'))
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={initial ? t('Нийтлэл засах', 'Edit post') : t('Шинэ нийтлэл', 'New post')}
      description={t('Найрсаг, хүндэтгэлтэй байцгаая. Зохисгүй үг автоматаар шүүгдэнэ.', 'Be kind and respectful. Offensive words are filtered automatically.')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button onClick={() => void submit()} disabled={f.title.trim().length < 4}>{initial ? t('Хадгалах', 'Save') : t('Нийтлэх', 'Post')}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label={t('Ангилал', 'Category')}>
          {(id) => (
            <Select id={id} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as CommunityCategory })}>
              {CATS.map((c) => <option key={c} value={c}>{pickL(COMM_L, c, lang)}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('Гарчиг', 'Title')} required>{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={140} />}</Field>
        <Field label={t('Агуулга', 'Body')}>{(id) => <Textarea id={id} rows={6} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />}</Field>
        <Switch checked={showCode} onChange={setShowCode} label={t('Код хавсаргах', 'Include a code snippet')} />
        {showCode ? (
          <div className="grid gap-2 sm:grid-cols-[160px_1fr]">
            <Select value={f.code_lang} onChange={(e) => setF({ ...f, code_lang: e.target.value })} aria-label={t('Хэл', 'Language')}>
              {['python', 'javascript', 'typescript', 'sql', 'java', 'csharp', 'html', 'bash', 'other'].map((l) => <option key={l} value={l}>{l}</option>)}
            </Select>
            <Textarea rows={8} className="font-mono text-[13px]" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} spellCheck={false} aria-label={t('Код', 'Code')} />
          </div>
        ) : null}
        {f.category === 'team' ? (
          <div className="grid gap-4 rounded-item bg-canvas p-4">
            <p className="text-[13px] font-semibold text-ink-2">Team Finder</p>
            <ChipSelect options={SKILLS} value={f.team_skills} onChange={(v) => setF({ ...f, team_skills: v })} label={t('Хэрэгтэй ур чадвар', 'Skills needed')} legend={t('Хэрэгтэй ур чадвар', 'Skills needed')} />
            <Field label={t('Багийн хэмжээ', 'Team size')} className="max-w-[160px]">
              {(id) => <Input id={id} type="number" min={2} max={10} value={f.team_size} onChange={(e) => setF({ ...f, team_size: Number(e.target.value) || 2 })} />}
            </Field>
            <Switch checked={f.team_open} onChange={(v) => setF({ ...f, team_open: v })} label={t('Гишүүн хайж байна', 'Accepting requests')} />
          </div>
        ) : null}
        <Field label={t('Шошго (таслалаар)', 'Tags (comma separated)')}>{(id) => <Input id={id} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="sql, power bi" />}</Field>
        <FilePicker value={f.attachments} onChange={(v) => setF({ ...f, attachments: v })} />
      </div>
    </Dialog>
  )
}
