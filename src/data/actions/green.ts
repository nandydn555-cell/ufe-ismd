import type { Plant } from '@/types/db'
import { store } from '../store'
import { audit, notify, PermissionError, requireRole, type Actor } from './core'
import { nowIso } from '@/lib/utils'

/* Green Friend — Ногоон найз (FR-70…FR-76).
   Anti-fraud: one check-in per plant every 20 hours, only by its owner,
   max 3 rewarded check-ins per user per day. Streak bonus is capped. */

export const CHECKIN_COOLDOWN_H = 20
export const POINTS_PER_CHECKIN = 10
export const NEGLECT_DAYS = 7

export function lastWatered(plantId: string, logs: { plant_id: string; created_at: string }[]) {
  const mine = logs.filter((l) => l.plant_id === plantId).sort((a, b) => b.created_at.localeCompare(a.created_at))
  return mine[0]?.created_at ?? null
}

export function plantHealth(plantId: string, logs: { plant_id: string; created_at: string }[]) {
  const last = lastWatered(plantId, logs)
  if (!last) return { level: 0, state: 'thirsty' as const }
  const daysSince = (Date.now() - new Date(last).getTime()) / 86400000
  if (daysSince > NEGLECT_DAYS) return { level: 0.2, state: 'neglected' as const }
  if (daysSince > 3) return { level: 0.55, state: 'thirsty' as const }
  return { level: 1, state: 'healthy' as const }
}

export function userPoints(userId: string, logs: { user_id: string; points: number }[]) {
  return logs.filter((l) => l.user_id === userId).reduce((s, l) => s + l.points, 0)
}

export async function adoptPlant(actor: Actor, plantId: string, how: 'chosen' | 'assigned' = 'chosen', forUser?: string) {
  requireRole(actor)
  const target = forUser ?? actor.id
  if (forUser && forUser !== actor.id) requireRole(actor, 'admin')
  const plants = await store.all('plants')
  const p = plants.find((x) => x.id === plantId)
  if (!p || p.status !== 'available') throw new Error('Энэ ургамал аль хэдийн эзэнтэй болсон байна.')
  if (plants.some((x) => x.owner_id === target && x.status === 'owned')) throw new Error('Нэг оюутан нэг ургамлын эзэн байна.')
  await store.update('plants', plantId, { status: 'owned', owner_id: target })
  await store.insert('plant_ownership', { plant_id: plantId, user_id: target, from_at: nowIso(), to_at: null, how })
  if (forUser) await notify([forUser], { title: 'Танд Ногоон найз оноогдлоо 🌱', body: `${p.name} (${p.species}) — ${p.location}`, link: '/app/green', kind: 'plant', dedupe_key: null })
  await audit(actor, 'plant.adopt', 'plants', plantId, { how, user: target })
}

export async function assignRandomPlant(actor: Actor) {
  const available = (await store.all('plants')).filter((p) => p.status === 'available')
  if (!available.length) throw new Error('Одоогоор чөлөөтэй ургамал алга. Админд хандана уу.')
  const p = available[Math.floor(Math.random() * available.length)]
  await adoptPlant(actor, p.id, 'assigned')
  return p
}

export async function waterPlant(actor: Actor, plant: Plant, via: 'qr' | 'button', scannedCode?: string) {
  requireRole(actor)
  if (plant.owner_id !== actor.id) throw new PermissionError('Зөвхөн ургамлын эзэн check-in хийнэ.')
  if (via === 'qr' && scannedCode !== plant.code) throw new Error('QR код таарахгүй байна.')
  const logs = await store.all('watering_logs')
  const last = lastWatered(plant.id, logs)
  if (last) {
    const hrs = (Date.now() - new Date(last).getTime()) / 3600000
    if (hrs < CHECKIN_COOLDOWN_H) {
      const wait = Math.ceil(CHECKIN_COOLDOWN_H - hrs)
      throw new Error(`Ургамлыг дөнгөж усалсан байна. ${wait} цагийн дараа дахин check-in хийнэ үү — хэт их ус ургамалд хортой 🌿`)
    }
  }
  const today = new Date().toISOString().slice(0, 10)
  const todayCount = logs.filter((l) => l.user_id === actor.id && l.created_at.slice(0, 10) === today).length
  if (todayCount >= 3) throw new Error('Өдөрт 3-аас дээш оноотой check-in хийх боломжгүй.')
  // streak bonus: consecutive check-ins within 3 days of each other
  const mine = logs.filter((l) => l.plant_id === plant.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  let streak = 0
  let prev = Date.now()
  for (const l of mine) {
    const t = new Date(l.created_at).getTime()
    if (prev - t <= 3 * 86400000) {
      streak++
      prev = t
    } else break
  }
  const bonus = Math.min(10, streak * 2)
  const points = POINTS_PER_CHECKIN + (via === 'qr' ? 2 : 0) + bonus
  await store.insert('watering_logs', { plant_id: plant.id, user_id: actor.id, points, via })
  return { points, streak: streak + 1 }
}

export async function transferPlant(actor: Actor, plant: Plant, toUserId: string, reason: 'transferred' | 'inherited') {
  if (plant.owner_id !== actor.id && !actor.roles.includes('admin')) throw new PermissionError()
  const plants = await store.all('plants')
  if (plants.some((x) => x.owner_id === toUserId && x.status === 'owned')) throw new Error('Хүлээн авагч оюутан аль хэдийн ургамалтай байна.')
  const own = (await store.all('plant_ownership')).find((o) => o.plant_id === plant.id && !o.to_at)
  if (own) await store.update('plant_ownership', own.id, { to_at: nowIso() })
  await store.insert('plant_ownership', { plant_id: plant.id, user_id: toUserId, from_at: nowIso(), to_at: null, how: reason })
  await store.update('plants', plant.id, { owner_id: toUserId, status: 'owned' })
  await notify([toUserId], { title: reason === 'inherited' ? 'Танд Ногоон найз өвлөгдлөө 🌱' : 'Танд ургамал шилжлээ', body: `${plant.name} — ${plant.location}`, link: '/app/green', kind: 'plant', dedupe_key: null })
  await audit(actor, 'plant.' + reason, 'plants', plant.id, { to: toUserId })
}

/** Graduation: take the plant home, or release it to the pool for the next student. */
export async function graduatePlant(actor: Actor, plant: Plant, choice: 'take_home' | 'release') {
  if (plant.owner_id !== actor.id) throw new PermissionError()
  const own = (await store.all('plant_ownership')).find((o) => o.plant_id === plant.id && !o.to_at)
  if (own) await store.update('plant_ownership', own.id, { to_at: nowIso() })
  if (choice === 'take_home') {
    await store.insert('plant_ownership', { plant_id: plant.id, user_id: actor.id, from_at: nowIso(), to_at: nowIso(), how: 'taken_home' })
    await store.update('plants', plant.id, { status: 'taken_home', owner_id: actor.id })
  } else {
    await store.update('plants', plant.id, { status: 'available', owner_id: null })
  }
  await audit(actor, 'plant.graduate.' + choice, 'plants', plant.id)
}

export async function addPlant(actor: Actor, input: Pick<Plant, 'name' | 'species' | 'location'>) {
  requireRole(actor, 'admin')
  const plants = await store.all('plants')
  const next = Math.max(100, ...plants.map((p) => parseInt(p.code.replace(/\D/g, '')) || 0)) + 1
  const row = await store.insert('plants', { ...input, code: 'PL-' + next, variant: next % 6, status: 'available', owner_id: null, planted_at: nowIso(), is_demo: false })
  await audit(actor, 'plant.create', 'plants', row.id)
  return row
}

/** FR-75: notify owners of plants without a check-in for 7 days (runs on admin/owner visits). */
export async function sweepNeglected() {
  const [plants, logs] = await Promise.all([store.all('plants'), store.all('watering_logs')])
  for (const p of plants) {
    if (p.status !== 'owned' || !p.owner_id) continue
    if (plantHealth(p.id, logs).state === 'neglected') {
      await notify([p.owner_id], { title: `${p.name} ус хүсэж байна`, body: `7-оос дээш хоног check-in хийгдээгүй байна (${p.location}).`, link: '/app/green', kind: 'plant', dedupe_key: 'neglect:' + p.id + ':' + new Date().toISOString().slice(0, 10) })
    }
  }
}
