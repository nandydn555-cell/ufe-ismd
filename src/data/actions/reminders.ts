import { store } from '../store'
import { notify } from './core'
import { isTargeted } from './news'

/* Reminder delivery (FR-15). Runs in the signed-in user's browser on load and
   every few minutes. Each reminder fires once (dedupe key per offset).
   Defaults: mandatory notices remind 1 day and 3 hours before their deadline,
   saved opportunities remind `remind_days` before. In Supabase mode the same
   rules can run as a scheduled Edge Function for email/Telegram (see README). */

export async function runReminders(userId: string) {
  const [profiles, anns, reads, rems, saved, opps] = await Promise.all([
    store.all('profiles'), store.all('announcements'), store.all('announcement_reads'), store.all('reminders'), store.all('saved_opportunities'), store.all('opportunities'),
  ])
  const me = profiles.find((p) => p.id === userId)
  if (!me) return
  const now = Date.now()
  const due = (deadline: string, offsetMin: number) => {
    const d = new Date(deadline).getTime()
    return now >= d - offsetMin * 60000 && now < d
  }
  const label = (min: number) => (min >= 1440 ? `${Math.round(min / 1440)} хоногийн` : `${Math.round(min / 60)} цагийн`)

  for (const a of anns) {
    if (a.status !== 'published' || !a.deadline || !isTargeted(a, me)) continue
    const custom = rems.find((r) => r.user_id === userId && r.source === 'announcement:' + a.id)
    if (custom?.muted) continue
    const acked = reads.find((r) => r.user_id === userId && r.announcement_id === a.id)?.acknowledged_at
    const offsets = custom ? custom.offsets_min : a.priority === 'mandatory' && !acked ? [1440, 180] : []
    for (const off of offsets) {
      if (!due(a.deadline, off)) continue
      await notify([userId], { title: `⏰ ${label(off)} дараа: ${a.title}`, body: 'Deadline Radar сануулга', link: `/app/news/${a.id}`, kind: 'deadline', dedupe_key: `rem:a:${a.id}:${off}` })
    }
  }
  for (const s of saved.filter((x) => x.user_id === userId)) {
    const o = opps.find((x) => x.id === s.opportunity_id)
    if (!o?.deadline || !s.remind_days) continue
    const off = s.remind_days * 1440
    if (due(o.deadline, off)) await notify([userId], { title: `⏰ ${s.remind_days} хоногийн дараа хаагдана: ${o.title}`, body: 'Хадгалсан боломж', link: '/app/opportunities?saved=1', kind: 'deadline', dedupe_key: `rem:o:${o.id}:${off}` })
  }
}
