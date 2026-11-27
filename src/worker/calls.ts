import { Hono } from 'hono'
import type {
  CallMode,
  CallParticipantStatus,
  CallStatus,
  CallSummary,
} from '../shared/types'
import type { AppContext } from './context'
import { award, isMember, profileRow, roomMembers } from './db'
import { readBody } from './util'

export const callRoutes = new Hono<AppContext>()

type CallRow = {
  id: string
  room_id: string
  starter_sub: string
  starter_name: string
  mode: string
  status: string
  created_at: number
  ended_at: number | null
}

type CallMemberRow = {
  call_id: string
  sub: string
  name: string
  status: string
  invited_at: number
  joined_at: number | null
  last_seen: number | null
}

const MEMBER_SELECT =
  'SELECT call_id, sub, name, status, invited_at, joined_at, last_seen FROM call_members WHERE call_id = ? ORDER BY invited_at ASC'

function asMode(value: string): CallMode {
  return value === 'direct' || value === 'room' ? value : 'group'
}

function asStatus(value: string): CallStatus {
  return value === 'ringing' || value === 'ended' ? value : 'active'
}

function asMemberStatus(value: string): CallParticipantStatus {
  if (value === 'joined' || value === 'declined' || value === 'left')
    return value
  return 'invited'
}

async function getCall(
  db: D1Database,
  id: string,
): Promise<{ call: CallRow; members: CallMemberRow[] } | null> {
  const call = await db
    .prepare(
      'SELECT id, room_id, starter_sub, starter_name, mode, status, created_at, ended_at FROM calls WHERE id = ?',
    )
    .bind(id)
    .first<CallRow>()
  if (!call) return null
  const rows = await db
    .prepare(MEMBER_SELECT)
    .bind(id)
    .all<CallMemberRow>()
  return { call, members: rows.results }
}

function summary(
  call: CallRow,
  members: CallMemberRow[],
  viewer: string,
): CallSummary {
  return {
    id: call.id,
    roomId: call.room_id,
    mode: asMode(call.mode),
    status: asStatus(call.status),
    starter: { sub: call.starter_sub, name: call.starter_name },
    createdAt: call.created_at,
    participants: members.map((member) => ({
      sub: member.sub,
      name: member.name,
      status: asMemberStatus(member.status),
      isStarter: member.sub === call.starter_sub,
      you: member.sub === viewer,
    })),
    youJoined: members.some(
      (member) => member.sub === viewer && member.status === 'joined',
    ),
    isStarter: call.starter_sub === viewer,
  }
}

async function endCall(db: D1Database, id: string): Promise<void> {
  await db
    .prepare(
      "UPDATE calls SET status = 'ended', ended_at = ? WHERE id = ? AND status != 'ended'",
    )
    .bind(Date.now(), id)
    .run()
}

/** Ring for 45 seconds, and finish calls whose joined browsers went quiet. */
async function cleanupCalls(db: D1Database): Promise<void> {
  const now = Date.now()
  await db
    .prepare(
      "UPDATE calls SET status = 'ended', ended_at = ? WHERE status = 'ringing' AND created_at < ?",
    )
    .bind(now, now - 45_000)
    .run()
  await db
    .prepare(
      `UPDATE calls SET status = 'ended', ended_at = ?
       WHERE status = 'active' AND id NOT IN (
         SELECT call_id FROM call_members
         WHERE status = 'joined' AND last_seen > ?
       )`,
    )
    .bind(now, now - 75_000)
    .run()
  await db
    .prepare('DELETE FROM call_signals WHERE created_at < ?')
    .bind(now - 15 * 60_000)
    .run()
}

async function touchMember(
  db: D1Database,
  callId: string,
  sub: string,
): Promise<void> {
  await db
    .prepare(
      'UPDATE call_members SET last_seen = ? WHERE call_id = ? AND sub = ?',
    )
    .bind(Date.now(), callId, sub)
    .run()
}

async function participant(
  db: D1Database,
  callId: string,
  sub: string,
): Promise<CallMemberRow | null> {
  return db
    .prepare(
      'SELECT call_id, sub, name, status, invited_at, joined_at, last_seen FROM call_members WHERE call_id = ? AND sub = ?',
    )
    .bind(callId, sub)
    .first<CallMemberRow>()
}

async function current(
  db: D1Database,
  callId: string,
  sub: string,
): Promise<CallSummary | null> {
  const found = await getCall(db, callId)
  return found ? summary(found.call, found.members, sub) : null
}

callRoutes.get('/api/groups/:id/call', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const roomId = c.req.param('id')
  if (!(await isMember(db, roomId, sub)))
    return c.json({ error: 'Join this room with its code first.' }, 403)
  await cleanupCalls(db)
  const call = await db
    .prepare(
      `SELECT c.id, c.room_id, c.starter_sub, c.starter_name, c.mode,
        c.status, c.created_at, c.ended_at
       FROM calls c
       JOIN call_members me ON me.call_id = c.id AND me.sub = ?
       WHERE c.room_id = ? AND c.status IN ('ringing', 'active')
         AND me.status IN ('invited', 'joined')
       ORDER BY c.created_at DESC LIMIT 1`,
    )
    .bind(sub, roomId)
    .first<CallRow>()
  if (!call) return c.json({ call: null })
  const members = await db
    .prepare(MEMBER_SELECT)
    .bind(call.id)
    .all<CallMemberRow>()
  return c.json({ call: summary(call, members.results, sub) })
})

callRoutes.post('/api/groups/:id/calls', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const roomId = c.req.param('id')
  const profile = await profileRow(db, sub)
  const body = await readBody(c)
  if (!profile) return c.json({ error: 'Set up your path first.' }, 409)
  if (!body) return c.json({ error: 'Choose who you want to call.' }, 400)
  if (!(await isMember(db, roomId, sub)))
    return c.json({ error: 'Join this room with its code first.' }, 403)

  const rawSubs = Array.isArray(body.subs)
    ? body.subs.filter((value): value is string => typeof value === 'string')
    : []
  const subs = [...new Set(rawSubs)].filter((value) => value !== sub)
  if (!subs.length)
    return c.json({ error: 'Choose at least one other person.' }, 400)
  const members = await roomMembers(db, roomId)
  const bySub = new Map(members.map((member) => [member.sub, member]))
  if (subs.some((value) => !bySub.has(value)))
    return c.json({ error: 'One of those people is not in this room.' }, 400)
  if (subs.length > 30)
    return c.json({ error: 'That is too many people for one call.' }, 400)

  await cleanupCalls(db)
  const live = await db
    .prepare(
      "SELECT id FROM calls WHERE room_id = ? AND status IN ('ringing', 'active') LIMIT 1",
    )
    .bind(roomId)
    .first<{ id: string }>()
  if (live)
    return c.json(
      { error: 'A call is already happening in this room. Join it or wait.' },
      409,
    )

  const mode: CallMode =
    subs.length === 1
      ? 'direct'
      : subs.length === members.length - 1
        ? 'room'
        : 'group'
  const id = crypto.randomUUID()
  const now = Date.now()
  const statements = [
    db
      .prepare(
        'INSERT INTO calls (id, room_id, starter_sub, starter_name, mode, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        id,
        roomId,
        sub,
        profile.display_name,
        mode,
        'ringing',
        now,
      ),
    db
      .prepare(
        "INSERT INTO call_members (call_id, sub, name, status, invited_at, joined_at, last_seen) VALUES (?, ?, ?, 'joined', ?, ?, ?)",
      )
      .bind(id, sub, profile.display_name, now, now, now),
  ]
  for (const invited of subs) {
    const member = bySub.get(invited)!
    statements.push(
      db
        .prepare(
          "INSERT INTO call_members (call_id, sub, name, status, invited_at) VALUES (?, ?, ?, 'invited', ?)",
        )
        .bind(id, member.sub, member.name, now + 1),
    )
  }
  await db.batch(statements)
  const created = await current(db, id, sub)
  return c.json({ call: created }, 201)
})

callRoutes.post('/api/calls/:id/answer', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const callId = c.req.param('id')
  const body = await readBody(c)
  if (!body || typeof body.accept !== 'boolean')
    return c.json({ error: 'Choose whether to join the call.' }, 400)
  const found = await getCall(db, callId)
  if (!found) return c.json({ error: 'That call has ended.' }, 404)
  if (!(await isMember(db, found.call.room_id, sub)))
    return c.json({ error: 'You are not in this room.' }, 403)
  if (found.call.status === 'ended')
    return c.json({ error: 'That call has ended.' }, 410)
  const me = found.members.find((member) => member.sub === sub)
  if (!me) return c.json({ error: 'You were not invited to this call.' }, 403)
  if (me.status === 'joined') return c.json({ call: summary(found.call, found.members, sub) })
  if (me.status !== 'invited')
    return c.json({ error: 'You already answered this call.' }, 409)

  const now = Date.now()
  if (!body.accept) {
    await db
      .prepare(
        "UPDATE call_members SET status = 'declined' WHERE call_id = ? AND sub = ?",
      )
      .bind(callId, sub)
      .run()
    const [waiting, joined] = await Promise.all([
      db
        .prepare(
          "SELECT COUNT(*) AS total FROM call_members WHERE call_id = ? AND status = 'invited'",
        )
        .bind(callId)
        .first<{ total: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) AS total FROM call_members WHERE call_id = ? AND status = 'joined'",
        )
        .bind(callId)
        .first<{ total: number }>(),
    ])
    if (!waiting?.total && (joined?.total ?? 0) <= 1) await endCall(db, callId)
    return c.json({ call: await current(db, callId, sub) })
  }

  await db
    .prepare(
      "UPDATE call_members SET status = 'joined', joined_at = ?, last_seen = ? WHERE call_id = ? AND sub = ?",
    )
    .bind(now, now, callId, sub)
    .run()
  if (found.call.status === 'ringing') {
    await db
      .prepare("UPDATE calls SET status = 'active' WHERE id = ?")
      .bind(callId)
      .run()
  }
  await Promise.all([
    award(db, sub, 'group'),
    award(db, found.call.starter_sub, 'group'),
  ])
  return c.json({ call: await current(db, callId, sub) })
})

callRoutes.post('/api/calls/:id/leave', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const callId = c.req.param('id')
  const found = await getCall(db, callId)
  if (!found) return c.json({ error: 'That call has ended.' }, 404)
  if (!(await isMember(db, found.call.room_id, sub)))
    return c.json({ error: 'You are not in this room.' }, 403)
  const me = found.members.find((member) => member.sub === sub)
  if (!me) return c.json({ error: 'You were not on this call.' }, 403)
  if (found.call.status === 'ended')
    return c.json({ call: summary(found.call, found.members, sub) })

  if (found.call.starter_sub === sub) {
    await endCall(db, callId)
    await db
      .prepare(
        "UPDATE call_members SET status = 'left' WHERE call_id = ? AND status IN ('invited', 'joined')",
      )
      .bind(callId)
      .run()
  } else {
    await db
      .prepare(
        "UPDATE call_members SET status = 'left' WHERE call_id = ? AND sub = ?",
      )
      .bind(callId, sub)
      .run()
    const joined = await db
      .prepare(
        "SELECT COUNT(*) AS total FROM call_members WHERE call_id = ? AND status = 'joined'",
      )
      .bind(callId)
      .first<{ total: number }>()
    if (!joined?.total) await endCall(db, callId)
  }
  return c.json({ call: await current(db, callId, sub) })
})

callRoutes.post('/api/calls/:id/end', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const callId = c.req.param('id')
  const found = await getCall(db, callId)
  if (!found) return c.json({ error: 'That call has ended.' }, 404)
  if (found.call.starter_sub !== sub)
    return c.json({ error: 'Only the person who started the call can end it.' }, 403)
  await endCall(db, callId)
  return c.json({ call: await current(db, callId, sub) })
})

callRoutes.get('/api/calls/:id', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const callId = c.req.param('id')
  const found = await getCall(db, callId)
  if (!found) return c.json({ error: 'That call has ended.' }, 404)
  if (!(await isMember(db, found.call.room_id, sub)))
    return c.json({ error: 'You are not in this room.' }, 403)
  const me = found.members.find((member) => member.sub === sub)
  if (!me) return c.json({ error: 'You were not invited to this call.' }, 403)
  if (found.call.status !== 'ended' && me.status === 'joined')
    await touchMember(db, callId, sub)
  return c.json({ call: summary(found.call, found.members, sub) })
})

callRoutes.post('/api/calls/:id/signals', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const callId = c.req.param('id')
  const body = await readBody(c)
  const found = await getCall(db, callId)
  if (!found) return c.json({ error: 'That call has ended.' }, 404)
  if (!(await isMember(db, found.call.room_id, sub)))
    return c.json({ error: 'You are not in this room.' }, 403)
  if (found.call.status !== 'active')
    return c.json({ error: 'The call is not connected yet.' }, 409)
  const me = found.members.find((member) => member.sub === sub)
  if (!me || me.status !== 'joined')
    return c.json({ error: 'Join the call before sending audio details.' }, 403)
  const to = body && typeof body.to === 'string' ? body.to : ''
  const kind = body && typeof body.kind === 'string' ? body.kind : ''
  const payload = body && typeof body.payload === 'string' ? body.payload : ''
  if (!to || !['offer', 'answer', 'ice'].includes(kind) || !payload)
    return c.json({ error: 'That call signal is incomplete.' }, 400)
  if (payload.length > 32_000)
    return c.json({ error: 'That call signal is too large.' }, 413)
  const target = found.members.find((member) => member.sub === to)
  if (!target || target.status !== 'joined' || target.sub === sub)
    return c.json({ error: 'That person is not on the call.' }, 409)
  await db
    .prepare(
      'INSERT INTO call_signals (call_id, from_sub, to_sub, kind, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(callId, sub, to, kind, payload, Date.now())
    .run()
  return c.json({ ok: true }, 201)
})

callRoutes.get('/api/calls/:id/signals', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const callId = c.req.param('id')
  const found = await getCall(db, callId)
  if (!found) return c.json({ error: 'That call has ended.' }, 404)
  if (!(await isMember(db, found.call.room_id, sub)))
    return c.json({ error: 'You are not in this room.' }, 403)
  const me = found.members.find((member) => member.sub === sub)
  if (!me) return c.json({ error: 'You were not invited to this call.' }, 403)
  if (me.status === 'joined') await touchMember(db, callId, sub)
  const after = Math.max(0, Number(c.req.query('after') ?? 0) || 0)
  const rows = await db
    .prepare(
      'SELECT seq, from_sub, kind, payload FROM call_signals WHERE call_id = ? AND to_sub = ? AND seq > ? ORDER BY seq ASC LIMIT 200',
    )
    .bind(callId, sub, after)
    .all<{ seq: number; from_sub: string; kind: string; payload: string }>()
  return c.json({
    signals: rows.results.map((row) => ({
      seq: row.seq,
      from: row.from_sub,
      kind: row.kind,
      payload: row.payload,
    })),
  })
})
