import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowBigUp, Bookmark, BookmarkCheck, Check, EyeOff, Flag, Pencil, Reply, Trash, Users, X } from 'lucide-react'
import type { Comment } from '@/types/db'
import { COMM_L, pickL, useLang } from '@/lib/i18n'
import { fmtDateTime, relative } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { addComment, deleteComment, deletePost, report, requestToJoin, respondToJoin, setHidden, toggleUpvote } from '@/data/actions/community'
import { toggleBookmark } from '@/data/actions/news'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Author, BackLink, FileList, LoginPrompt, RichText, useBase } from '../shared'
import { PostEditor } from './Community'

const REASONS: [string, string][] = [
  ['Доромжилсон, хүндэтгэлгүй', 'Abusive or disrespectful'],
  ['Спам, зар сурталчилгаа', 'Spam or advertising'],
  ['Хувийн мэдээлэл задруулсан', 'Shares private information'],
  ['Хуурамч, төөрөгдүүлсэн', 'False or misleading'],
  ['Бусад', 'Other'],
]

export default function PostDetail() {
  const { id } = useParams()
  const { t, lang } = useLang()
  const base = useBase()
  const navigate = useNavigate()
  const { userId, has } = useAuth()
  const actor = useActor()
  const posts = useTable('posts')
  const comments = useTable('comments')
  const reactions = useTable('reactions')
  const bookmarks = useTable('bookmarks')
  const teamReqs = useTable('team_requests')
  const pmap = useProfileMap()
  const { run } = useToast()
  const [body, setBody] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [edit, setEdit] = useState(false)
  const [reporting, setReporting] = useState<{ kind: 'post' | 'comment'; id: string } | null>(null)
  const [joinMsg, setJoinMsg] = useState('')
  const signedIn = !!userId && base === '/app'
  const isMod = has('admin', 'head')
  const p = posts.find((x) => x.id === id)

  const thread = useMemo(() => {
    const list = comments.filter((c) => c.post_id === id && (!c.hidden || isMod)).sort((a, b) => a.created_at.localeCompare(b.created_at))
    return { roots: list.filter((c) => !c.parent_id), kids: (pid: string) => list.filter((c) => c.parent_id === pid) }
  }, [comments, id, isMod])
  const votes = (kind: 'post' | 'comment', tid: string) => reactions.filter((r) => r.target_kind === kind && r.target_id === tid)
  const voted = (kind: 'post' | 'comment', tid: string) => reactions.some((r) => r.target_kind === kind && r.target_id === tid && r.user_id === userId)

  if (!p || (p.hidden && !isMod && p.author_id !== userId)) {
    return <Empty title={t('Нийтлэл олдсонгүй', 'Post not found')} action={<Button variant="secondary" onClick={() => navigate(`${base}/community`)}>Community</Button>} />
  }
  const saved = bookmarks.some((b) => b.user_id === userId && b.kind === 'post' && b.ref_id === p.id)
  const reqs = teamReqs.filter((r) => r.post_id === p.id)
  const myReq = reqs.find((r) => r.user_id === userId)
  const mine = p.author_id === userId

  const CommentItem = ({ c, depth = 0 }: { c: Comment; depth?: number }) => (
    <li className={cn('py-3', depth && 'ml-6 border-l-2 border-line pl-4')}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Author p={pmap.get(c.author_id)} sub={relative(c.created_at, lang)} />
          <p className={cn('mt-1.5 whitespace-pre-line text-[14px] leading-6 text-ink-2', c.hidden && 'italic text-muted')}>{c.hidden ? t('[Нуугдсан сэтгэгдэл] ', '[Hidden] ') + c.body : c.body}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px]">
            <button type="button" disabled={!signedIn} onClick={() => actor && void run(() => toggleUpvote(actor, 'comment', c.id))} className={cn('inline-flex items-center gap-1 font-semibold', voted('comment', c.id) ? 'text-brand' : 'text-muted hover:text-brand')} aria-pressed={voted('comment', c.id)}>
              <ArrowBigUp className="size-4" aria-hidden /> {votes('comment', c.id).length}
            </button>
            {signedIn && depth === 0 ? (
              <button type="button" onClick={() => setReplyTo(c)} className="inline-flex items-center gap-1 font-semibold text-muted hover:text-ink">
                <Reply className="size-3.5" aria-hidden /> {t('Хариулах', 'Reply')}
              </button>
            ) : null}
            {signedIn && c.author_id !== userId ? (
              <button type="button" onClick={() => setReporting({ kind: 'comment', id: c.id })} className="inline-flex items-center gap-1 text-muted hover:text-must">
                <Flag className="size-3.5" aria-hidden /> {t('Мэдээлэх', 'Report')}
              </button>
            ) : null}
            {actor && (c.author_id === userId || isMod) ? (
              <button type="button" onClick={() => void run(() => deleteComment(actor, c.id))} className="inline-flex items-center gap-1 text-muted hover:text-must">
                <Trash className="size-3.5" aria-hidden /> {t('Устгах', 'Delete')}
              </button>
            ) : null}
            {actor && isMod ? (
              <button type="button" onClick={() => void run(() => setHidden(actor, 'comment', c.id, !c.hidden))} className="inline-flex items-center gap-1 text-muted hover:text-ink">
                <EyeOff className="size-3.5" aria-hidden /> {c.hidden ? t('Харуулах', 'Unhide') : t('Нуух', 'Hide')}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {depth === 0 && thread.kids(c.id).length ? (
        <ul>
          {thread.kids(c.id).map((k) => (
            <CommentItem key={k.id} c={k} depth={1} />
          ))}
        </ul>
      ) : null}
    </li>
  )

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to={`${base}/community`}>Community</BackLink>
      <article className="rounded-panel border border-line bg-white p-5 shadow-soft md:p-7">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">{pickL(COMM_L, p.category, lang)}</Badge>
          {p.hidden ? <Badge tone="must">{t('Нуугдсан', 'Hidden')}</Badge> : null}
          {p.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
        </div>
        <h1 className="mt-3 font-display text-[28px] leading-tight tracking-[-0.01em] text-ink md:text-[34px]">{p.title}</h1>
        <div className="mt-3">
          <Author p={pmap.get(p.author_id)} size="md" sub={fmtDateTime(p.created_at, lang) + (p.edited_at ? ' · ' + t('засварласан', 'edited') : '')} />
        </div>
        {p.body ? <RichText text={p.body} className="mt-5" /> : null}
        {p.code ? (
          <div className="mt-5">
            <p className="mb-1 text-[11.5px] font-semibold text-muted">{p.code_lang}</p>
            <pre className="code"><code>{p.code}</code></pre>
          </div>
        ) : null}
        {p.attachments.length ? <FileList files={p.attachments} className="mt-5" /> : null}
        {p.tags.length ? (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {p.tags.map((x) => (
              <span key={x} className="rounded-chip bg-canvas px-2 py-0.5 text-[12px] font-medium text-ink-2 ring-1 ring-line">#{x}</span>
            ))}
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
          <Button variant={voted('post', p.id) ? 'soft' : 'secondary'} size="sm" disabled={!signedIn} aria-pressed={voted('post', p.id)} onClick={() => actor && void run(() => toggleUpvote(actor, 'post', p.id))}>
            <ArrowBigUp aria-hidden /> {votes('post', p.id).length}
          </Button>
          {signedIn ? (
            <>
              <Button variant="secondary" size="sm" aria-pressed={saved} onClick={() => void run(() => toggleBookmark(userId!, 'post', p.id))}>
                {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />} {saved ? t('Хадгалсан', 'Saved') : t('Хадгалах', 'Save')}
              </Button>
              {!mine ? (
                <Button variant="ghost" size="sm" onClick={() => setReporting({ kind: 'post', id: p.id })}>
                  <Flag aria-hidden /> {t('Мэдээлэх', 'Report')}
                </Button>
              ) : null}
              {mine ? (
                <Button variant="ghost" size="sm" onClick={() => setEdit(true)}>
                  <Pencil aria-hidden /> {t('Засах', 'Edit')}
                </Button>
              ) : null}
              {actor && (mine || isMod) ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-must"
                  onClick={async () => {
                    if (!confirm(t('Нийтлэлийг устгах уу? Сэтгэгдлүүд хамт устна.', 'Delete this post and its comments?'))) return
                    const ok = await run(async () => {
                      await deletePost(actor, p.id)
                      return true
                    }, t('Устгагдлаа', 'Deleted'))
                    if (ok) navigate(`${base}/community`)
                  }}
                >
                  <Trash aria-hidden /> {t('Устгах', 'Delete')}
                </Button>
              ) : null}
              {actor && isMod ? (
                <Button variant="ghost" size="sm" onClick={() => void run(() => setHidden(actor, 'post', p.id, !p.hidden))}>
                  <EyeOff aria-hidden /> {p.hidden ? t('Харуулах', 'Unhide') : t('Нуух', 'Hide')}
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </article>

      {p.category === 'team' ? (
        <Card className="mt-5 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Users className="size-4 text-brand" aria-hidden /> Team Finder · {reqs.filter((r) => r.status === 'accepted').length + 1}/{p.team_size}
          </p>
          {p.team_skills.length ? <p className="mt-1 text-[13px] text-muted">{t('Хэрэгтэй', 'Needs')}: {p.team_skills.join(', ')}</p> : null}
          {mine ? (
            <ul className="mt-4 grid gap-2">
              {!reqs.length ? <li className="text-[13px] text-muted">{t('Одоогоор хүсэлт ирээгүй.', 'No requests yet.')}</li> : null}
              {reqs.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-item border border-line px-3 py-2">
                  <div className="min-w-0">
                    <Author p={pmap.get(r.user_id)} sub={r.message || '—'} />
                  </div>
                  {r.status === 'pending' && actor ? (
                    <div className="flex gap-1.5">
                      <Button size="sm" variant="leaf" onClick={() => void run(() => respondToJoin(actor, r.id, true), t('Хүлээн авлаа', 'Accepted'))}>
                        <Check aria-hidden /> {t('Авах', 'Accept')}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => void run(() => respondToJoin(actor, r.id, false))}>
                        <X aria-hidden /> {t('Татгалзах', 'Decline')}
                      </Button>
                    </div>
                  ) : (
                    <Badge tone={r.status === 'accepted' ? 'leaf' : 'neutral'}>{r.status === 'accepted' ? t('Багт орсон', 'In the team') : t('Татгалзсан', 'Declined')}</Badge>
                  )}
                </li>
              ))}
            </ul>
          ) : signedIn ? (
            myReq ? (
              <p className="mt-3 text-[13.5px] text-ink-2">
                {t('Таны хүсэлт', 'Your request')}: <b>{myReq.status === 'pending' ? t('хүлээгдэж байна', 'pending') : myReq.status === 'accepted' ? t('зөвшөөрөгдсөн 🎉', 'accepted 🎉') : t('татгалзсан', 'declined')}</b>
              </p>
            ) : p.team_open ? (
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (actor) void run(() => requestToJoin(actor, p.id, joinMsg), t('Хүсэлт илгээгдлээ', 'Request sent'))
                }}
              >
                <input className="h-10 flex-1 rounded-item border border-line-2/80 px-3 text-sm" value={joinMsg} onChange={(e) => setJoinMsg(e.target.value)} placeholder={t('Өөрийгөө товч танилцуулах…', 'Introduce yourself briefly…')} aria-label={t('Мессеж', 'Message')} />
                <Button type="submit">{t('Багт нэгдэх хүсэлт', 'Ask to join')}</Button>
              </form>
            ) : (
              <p className="mt-3 text-[13.5px] text-muted">{t('Энэ баг гишүүн хайхаа зогсоосон.', 'This team is no longer recruiting.')}</p>
            )
          ) : null}
        </Card>
      ) : null}

      <section className="mt-6" aria-label={t('Сэтгэгдэл', 'Comments')}>
        <h2 className="text-[15px] font-semibold text-ink">{t('Сэтгэгдэл', 'Comments')} · {thread.roots.length}</h2>
        {signedIn && actor ? (
          <form
            className="mt-3 grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void run(async () => {
                await addComment(actor, p.id, body, replyTo?.id ?? null)
                setBody('')
                setReplyTo(null)
              })
            }}
          >
            {replyTo ? (
              <p className="flex items-center gap-2 text-[12.5px] text-muted">
                {t('Хариулж байна', 'Replying to')} @{pmap.get(replyTo.author_id)?.nickname}
                <button type="button" className="font-semibold text-brand" onClick={() => setReplyTo(null)}>{t('болих', 'cancel')}</button>
              </p>
            ) : null}
            <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('Сэтгэгдэл бичих…', 'Write a comment…')} aria-label={t('Сэтгэгдэл', 'Comment')} />
            <Button type="submit" className="justify-self-end" disabled={!body.trim()}>{t('Илгээх', 'Send')}</Button>
          </form>
        ) : !signedIn ? (
          <div className="mt-3">
            <LoginPrompt />
          </div>
        ) : null}
        <ul className="mt-2 divide-y divide-line">
          {thread.roots.map((c) => (
            <CommentItem key={c.id} c={c} />
          ))}
        </ul>
      </section>

      {edit ? <PostEditor onClose={() => setEdit(false)} initial={p} /> : null}
      {reporting && actor ? <ReportDialog onClose={() => setReporting(null)} onSubmit={(reason) => run(() => report(actor, reporting.kind, reporting.id, reason), t('Мэдээлэл илгээгдлээ. Баярлалаа.', 'Report sent. Thank you.'))} /> : null}
    </div>
  )
}

export function ReportDialog({ onClose, onSubmit }: { onClose: () => void; onSubmit: (reason: string) => Promise<unknown> }) {
  const { t, lang } = useLang()
  const [r, setR] = useState(REASONS[0][0])
  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={t('Зохисгүй агуулга мэдээлэх', 'Report content')}
      description={t('Модератор хянаж шийдвэрлэнэ. Таны нэр нийтлэгчид харагдахгүй.', 'A moderator will review it. The author will not see your name.')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button variant="danger" onClick={async () => { await onSubmit(r); onClose() }}>{t('Мэдээлэх', 'Report')}</Button>
        </>
      }
    >
      <Select value={r} onChange={(e) => setR(e.target.value)} aria-label={t('Шалтгаан', 'Reason')}>
        {REASONS.map(([mn, en]) => (
          <option key={mn} value={mn}>{lang === 'en' ? en : mn}</option>
        ))}
      </Select>
    </Dialog>
  )
}
