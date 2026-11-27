import { Hono } from 'hono'
import { PROMPTS, SCENARIOS, dailyIndex } from '../shared/content'
import type { GroupDetail } from '../shared/types'
import type { AppContext } from './context'
import {
  getRoom,
  isMember,
  listGroups,
  memberStreak,
  profileRow,
  roomMembers,
  todayKey,
  uniqueRoomCode,
} from './db'
import { asLevel, clean, isLevel, readBody } from './util'

export const groupRoutes = new Hono<AppContext>()

const roomCodes = /^[A-Z0-9]{6}$/

groupRoutes.get('/api/groups', async (c) => {
  const groups = await listGroups(c.get('db'), c.get('user').sub)
  return c.json({ groups })
})

groupRoutes.post('/api/groups', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const profile = await profileRow(db, sub)
  const body = await readBody(c)
  if (!profile || !body) return c.json({ error: 'Set up your path first.' }, 400)
  const name = clean(body.name, 40)
  const scenarioId = typeof body.scenario === 'string' ? body.scenario : ''
  const scenario = SCENARIOS.find((item) => item.id === scenarioId)
  if (!name)
    return c.json({ error: 'Give the room a name people will recognise.' }, 400)
  if (!scenario) return c.json({ error: 'Pick a scene for the room.' }, 400)
  const level = isLevel(body.level) ? body.level : asLevel(profile.level)
  const code = await uniqueRoomCode(db)
  const id = crypto.randomUUID()
  const now = Date.now()
  await db
    .prepare(
      'INSERT INTO rooms (id, code, name, host_sub, scenario, level, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .bind(id, code, name, sub, scenario.id, level, now)
    .run()
  await db
    .prepare(
      'INSERT INTO room_members (room_id, sub, name, joined_at, last_seen) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(id, sub, profile.display_name, now, now)
    .run()
  const detail = await getRoom(db, id, sub)
  return c.json({ group: detail?.summary }, 201)
})

groupRoutes.post('/api/groups/join', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const profile = await profileRow(db, sub)
  const body = await readBody(c)
  if (!profile || !body) return c.json({ error: 'Set up your path first.' }, 400)
  const code = clean(body.code, 12)?.toUpperCase().replace(/\s+/g, '') ?? ''
  if (!roomCodes.test(code))
    return c.json({ error: 'A room code is six letters and numbers.' }, 400)
  const room = await db
    .prepare('SELECT id FROM rooms WHERE code = ?')
    .bind(code)
    .first<{ id: string }>()
  if (!room)
    return c.json(
      { error: 'No room matches that code yet. Check the letters and try again.' },
      404,
    )
  const now = Date.now()
  await db
    .prepare(
      `INSERT INTO room_members (room_id, sub, name, joined_at, last_seen) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(room_id, sub) DO UPDATE SET name = excluded.name, last_seen = excluded.last_seen`,
    )
    .bind(room.id, sub, profile.display_name, now, now)
    .run()
  const detail = await getRoom(db, room.id, sub)
  return c.json({ group: detail?.summary })
})

groupRoutes.get('/api/groups/:id', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const roomId = c.req.param('id')
  if (!(await isMember(db, roomId, sub)))
    return c.json({ error: 'Join this room with its code first.' }, 403)
  const detail = await getRoom(db, roomId, sub)
  if (!detail) return c.json({ error: 'That room has closed.' }, 404)
  const now = Date.now()
  await db
    .prepare(
      'UPDATE room_members SET last_seen = ? WHERE room_id = ? AND sub = ? AND last_seen < ?',
    )
    .bind(now, roomId, sub, now - 45_000)
    .run()
  const members = await roomMembers(db, roomId)
  const scenarioIndex = Math.max(
    0,
    SCENARIOS.findIndex((scenario) => scenario.id === detail.room.scenario),
  )
  const payload: GroupDetail = {
    group: detail.summary,
    members: members.map((member) => ({
      sub: member.sub,
      name: member.name,
      isHost: member.sub === detail.room.host_sub,
      you: member.sub === sub,
      lastSeen: member.last_seen,
    })),
    prompt: dailyIndex(todayKey(), PROMPTS.length, scenarioIndex + 1),
    memberStreak: await memberStreak(db, roomId, sub),
  }
  return c.json(payload)
})

groupRoutes.post('/api/groups/:id/leave', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const roomId = c.req.param('id')
  if (!(await isMember(db, roomId, sub)))
    return c.json({ error: 'You are not in this room.' }, 404)
  const room = await db
    .prepare('SELECT host_sub FROM rooms WHERE id = ?')
    .bind(roomId)
    .first<{ host_sub: string }>()
  await db
    .prepare('DELETE FROM room_members WHERE room_id = ? AND sub = ?')
    .bind(roomId, sub)
    .run()
  const remaining = await db
    .prepare(
      'SELECT sub FROM room_members WHERE room_id = ? ORDER BY joined_at ASC LIMIT 1',
    )
    .bind(roomId)
    .first<{ sub: string }>()
  if (!remaining) {
    await db.prepare('DELETE FROM rooms WHERE id = ?').bind(roomId).run()
  } else if (room?.host_sub === sub) {
    await db
      .prepare('UPDATE rooms SET host_sub = ? WHERE id = ?')
      .bind(remaining.sub, roomId)
      .run()
  }
  return c.json({ ok: true })
})

