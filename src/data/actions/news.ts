import type { Announcement, Profile } from '@/types/db'
import { store } from '../store'
import { audit, isStaff, notify, PermissionError, requireRole, type Actor } from './core'
import { nowIso } from '@/lib/utils'

/* Announcements, read / acknowledge state and bookmarks (FR-06…FR-14). */

export function isTargeted(a: Announcement, p: Pick<Profile, 'year' | 'program'> | null) {
  if (!p) return a.audience_years.length === 0 && a.audience_programs.length === 0
  const yearOk = !a.audience_years.length || a.audience_years.includes(p.year)
  const progOk = !a.audience_programs.length || a.audience_programs.includes(p.program)
  return yearOk && progOk
}

export type AnnouncementInput = Pick<
  Announcement,
  'title' | 'body' | 'category' | 'priority' | 'audience_years' | 'audience_programs' | 'deadline' | 'pinned' | 'attachments' | 'club_id'
>

export async function saveAnnouncement(actor: Actor, input: AnnouncementInput, opts: { id?: string; publish: boolean }) {
  requireRole(actor, 'teacher', 'head', 'admin')
  if (!input.title.trim() || !input.body.trim()) throw new Error('Гарчиг болон агуулга заавал.')
  const wasPublished = opts.id ? (await store.all('announcements')).find((a) => a.id === opts.id)?.status === 'published' : false
  let row: Announcement
  if (opts.id) {
    const patch: Partial<Announcement> = { ...input, status: opts.publish ? 'published' : 'draft' }
    if (!opts.publish) patch.published_at = null
    else if (!wasPublished) patch.published_at = nowIso()
    row = await store.update('announcements', opts.id, patch)
    await audit(actor, opts.publish ? 'announcement.update' : 'announcement.draft', 'announcements', row.id)
  } else {
    row = await store.insert('announcements', {
      ...input,
      author_id: actor.id,
      status: opts.publish ? 'published' : 'draft',
      published_at: opts.publish ? nowIso() : null,
      is_demo: false,
    })
    await audit(actor, opts.publish ? 'announcement.publish' : 'announcement.draft', 'announcements', row.id, { priority: row.priority })
  }
  if (opts.publish && !wasPublished) {
    const profiles = await store.all('profiles')
    const roles = await store.all('user_roles')
    const students = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
    const targets = profiles.filter((p) => students.has(p.id) && p.id !== actor.id && !p.is_demo && isTargeted(row, p)).map((p) => p.id)
    await notify(targets, {
      title: (row.priority === 'mandatory' ? 'Заавал: ' : row.priority === 'important' ? 'Анхаарах: ' : '') + row.title,
      body: row.deadline ? 'Deadline Radar-т нэмэгдлээ.' : 'Шинэ мэдээ нийтлэгдлээ.',
      link: `/app/news/${row.id}`,
      kind: 'announcement',
      dedupe_key: 'ann:' + row.id,
    })
  }
  return row
}

export async function deleteAnnouncement(actor: Actor, id: string) {
  requireRole(actor, 'teacher', 'head', 'admin')
  const a = (await store.all('announcements')).find((x) => x.id === id)
  if (!a) return
  if (a.author_id !== actor.id && !actor.roles.some((r) => r === 'admin' || r === 'head')) throw new PermissionError('Зөвхөн өөрийн нийтэлсэн мэдээг устгана.')
  await store.remove('announcements', id)
  const reads = (await store.all('announcement_reads')).filter((r) => r.announcement_id === id)
  await Promise.all(reads.map((r) => store.remove('announcement_reads', r.id)))
  await audit(actor, 'announcement.delete', 'announcements', id, { title: a.title })
}

export async function markRead(userId: string, annId: string) {
  const reads = await store.all('announcement_reads')
  if (reads.some((r) => r.user_id === userId && r.announcement_id === annId)) return
  await store.insert('announcement_reads', { announcement_id: annId, user_id: userId, read_at: nowIso(), acknowledged_at: null })
}

export async function acknowledge(userId: string, annId: string) {
  await markRead(userId, annId)
  const r = (await store.all('announcement_reads')).find((x) => x.user_id === userId && x.announcement_id === annId)
  if (r && !r.acknowledged_at) await store.update('announcement_reads', r.id, { acknowledged_at: nowIso() })
}

export async function togglePin(actor: Actor, a: Announcement) {
  if (!isStaff(actor)) throw new PermissionError()
  await store.update('announcements', a.id, { pinned: !a.pinned })
}

export async function toggleBookmark(userId: string, kind: 'announcement' | 'post' | 'opportunity' | 'project', refId: string) {
  const all = await store.all('bookmarks')
  const ex = all.find((b) => b.user_id === userId && b.kind === kind && b.ref_id === refId)
  if (ex) await store.remove('bookmarks', ex.id)
  else await store.insert('bookmarks', { user_id: userId, kind, ref_id: refId })
  return !ex
}

export async function setReminder(userId: string, source: string, offsets_min: number[], muted = false) {
  const all = await store.all('reminders')
  const ex = all.find((r) => r.user_id === userId && r.source === source)
  if (ex) await store.update('reminders', ex.id, { offsets_min, muted })
  else await store.insert('reminders', { user_id: userId, source, offsets_min, muted })
}
