import type { Post } from '@/types/db'
import { store } from '../store'
import { audit, isAdmin, notify, PermissionError, requireRole, usersWithRole, type Actor } from './core'
import { findProfanity } from '@/lib/moderation'
import { nowIso } from '@/lib/utils'

/* Student community: posts, comments, upvotes, reports, moderation and
   Team Finder join requests. */

function checkText(...parts: string[]) {
  const bad = findProfanity(parts.join(' '))
  if (bad) throw new Error('Зохисгүй үг илэрлээ. Найрсаг, хүндэтгэлтэй байхыг хүсье.')
}

export type PostInput = Pick<Post, 'category' | 'title' | 'body' | 'code' | 'code_lang' | 'tags' | 'attachments' | 'team_skills' | 'team_size' | 'team_open'>

export async function createPost(actor: Actor, input: PostInput) {
  requireRole(actor)
  if (!actor.profile?.nickname) throw new Error('Эхлээд nickname болон дүрээ үүсгэнэ үү.')
  if (input.title.trim().length < 4) throw new Error('Гарчиг хэт богино байна.')
  checkText(input.title, input.body)
  const row = await store.insert('posts', { ...input, author_id: actor.id, hidden: false, edited_at: null, is_demo: false })
  await audit(actor, 'post.create', 'posts', row.id)
  return row
}

export async function updatePost(actor: Actor, id: string, input: PostInput) {
  const p = (await store.all('posts')).find((x) => x.id === id)
  if (!p || p.author_id !== actor.id) throw new PermissionError('Зөвхөн өөрийн нийтлэлийг засна.')
  checkText(input.title, input.body)
  await store.update('posts', id, { ...input, edited_at: nowIso() })
}

export async function deletePost(actor: Actor, id: string) {
  const p = (await store.all('posts')).find((x) => x.id === id)
  if (!p) return
  if (p.author_id !== actor.id && !isAdmin(actor)) throw new PermissionError()
  await store.remove('posts', id)
  for (const c of (await store.all('comments')).filter((c) => c.post_id === id)) await store.remove('comments', c.id)
  await audit(actor, 'post.delete', 'posts', id)
}

export async function addComment(actor: Actor, postId: string, body: string, parentId: string | null) {
  requireRole(actor)
  if (!body.trim()) return
  checkText(body)
  const c = await store.insert('comments', { post_id: postId, parent_id: parentId, author_id: actor.id, body: body.trim(), hidden: false })
  const post = (await store.all('posts')).find((p) => p.id === postId)
  const parent = parentId ? (await store.all('comments')).find((x) => x.id === parentId) : null
  const to = [post?.author_id, parent?.author_id].filter((u): u is string => !!u && u !== actor.id)
  await notify(to, { title: `@${actor.profile?.nickname} хариу бичлээ`, body: post?.title || '', link: `/app/community/${postId}`, kind: 'community', dedupe_key: 'cmt:' + c.id })
}

export async function deleteComment(actor: Actor, id: string) {
  const c = (await store.all('comments')).find((x) => x.id === id)
  if (!c) return
  if (c.author_id !== actor.id && !isAdmin(actor)) throw new PermissionError()
  await store.remove('comments', id)
}

export async function toggleUpvote(actor: Actor, kind: 'post' | 'comment', id: string) {
  requireRole(actor)
  const all = await store.all('reactions')
  const ex = all.find((r) => r.user_id === actor.id && r.target_kind === kind && r.target_id === id)
  if (ex) await store.remove('reactions', ex.id)
  else await store.insert('reactions', { user_id: actor.id, target_kind: kind, target_id: id })
}

export async function report(actor: Actor, kind: 'post' | 'comment' | 'course_feedback', id: string, reason: string) {
  requireRole(actor)
  const ex = (await store.all('reports')).find((r) => r.reporter_id === actor.id && r.target_id === id && r.status === 'open')
  if (ex) throw new Error('Та үүнийг аль хэдийн мэдээлсэн байна.')
  await store.insert('reports', { reporter_id: actor.id, target_kind: kind, target_id: id, reason, status: 'open', resolved_by: null })
  await notify(await usersWithRole('admin'), { title: 'Шинэ мэдээлэл (report)', body: reason, link: '/app/admin?tab=moderation', kind: 'system', dedupe_key: 'rep:' + kind + id })
}

export async function moderate(actor: Actor, reportId: string, action: 'hide' | 'dismiss') {
  requireRole(actor, 'admin', 'head')
  const r = (await store.all('reports')).find((x) => x.id === reportId)
  if (!r) return
  if (action === 'hide') {
    if (r.target_kind === 'post') await store.update('posts', r.target_id, { hidden: true })
    if (r.target_kind === 'comment') await store.update('comments', r.target_id, { hidden: true })
    if (r.target_kind === 'course_feedback') await store.update('course_feedback', r.target_id, { status: 'rejected' })
  }
  await store.update('reports', reportId, { status: action === 'hide' ? 'resolved' : 'dismissed', resolved_by: actor.id })
  await audit(actor, 'moderation.' + action, r.target_kind, r.target_id, { reason: r.reason })
}

export async function setHidden(actor: Actor, kind: 'post' | 'comment', id: string, hidden: boolean) {
  requireRole(actor, 'admin', 'head')
  await store.update(kind === 'post' ? 'posts' : 'comments', id, { hidden })
  await audit(actor, hidden ? 'moderation.hide' : 'moderation.unhide', kind, id)
}

export async function requestToJoin(actor: Actor, postId: string, message: string) {
  requireRole(actor)
  const post = (await store.all('posts')).find((p) => p.id === postId)
  if (!post || !post.team_open) throw new Error('Энэ баг гишүүн хайхаа зогсоосон.')
  if (post.author_id === actor.id) throw new Error('Өөрийн багт хүсэлт илгээх боломжгүй.')
  const ex = (await store.all('team_requests')).find((t) => t.post_id === postId && t.user_id === actor.id)
  if (ex) throw new Error('Та хүсэлт илгээсэн байна.')
  await store.insert('team_requests', { post_id: postId, user_id: actor.id, message, status: 'pending' })
  await notify([post.author_id], { title: 'Багт нэгдэх хүсэлт', body: `@${actor.profile?.nickname}: ${message || post.title}`, link: `/app/community/${postId}`, kind: 'community', dedupe_key: null })
}

export async function respondToJoin(actor: Actor, requestId: string, accept: boolean) {
  const r = (await store.all('team_requests')).find((x) => x.id === requestId)
  if (!r) return
  const post = (await store.all('posts')).find((p) => p.id === r.post_id)
  if (!post || post.author_id !== actor.id) throw new PermissionError()
  await store.update('team_requests', requestId, { status: accept ? 'accepted' : 'declined' })
  await notify([r.user_id], { title: accept ? 'Таныг багт хүлээн авлаа 🎉' : 'Багийн хүсэлт татгалзагдлаа', body: post.title, link: `/app/community/${post.id}`, kind: 'community', dedupe_key: null })
  if (accept) {
    const accepted = (await store.all('team_requests')).filter((t) => t.post_id === post.id && t.status === 'accepted').length
    if (post.team_size && accepted + 1 >= post.team_size) await store.update('posts', post.id, { team_open: false })
  }
}
