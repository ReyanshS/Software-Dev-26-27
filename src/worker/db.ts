import type {
  ChatMessage,
  DailyKind,
  DayLog,
  GroupSummary,
  Level,
  Phrase,
  PracticeSession,
  Profile,
} from '../shared/types'

const schema = [
  `CREATE TABLE IF NOT EXISTS profiles (
    sub TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    known_lang TEXT NOT NULL,
    learn_lang TEXT NOT NULL,
    level TEXT NOT NULL,
    goal INTEGER NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    onboarded_at INTEGER,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS daily (
    sub TEXT NOT NULL,
    day TEXT NOT NULL,
    flags INTEGER NOT NULL DEFAULT 0,
    xp INTEGER NOT NULL DEFAULT 0,
    ai_calls INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (sub, day)
  )`,
  `CREATE TABLE IF NOT EXISTS phrases (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    text TEXT NOT NULL,
    translation TEXT NOT NULL,
    source TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS phrases_owner ON phrases(owner_sub, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    owner_sub TEXT NOT NULL,
    scenario TEXT NOT NULL,
    level TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    last_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_owner ON sessions(owner_sub, last_at DESC)`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    owner_sub TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    gloss TEXT,
    note TEXT,
    source TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS messages_session ON messages(session_id, created_at ASC)`,
  `CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    host_sub TEXT NOT NULL,
    scenario TEXT NOT NULL,
    level TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS room_members (
    room_id TEXT NOT NULL,
    sub TEXT NOT NULL,
    name TEXT NOT NULL,
    joined_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    PRIMARY KEY (room_id, sub)
  )`,
  `CREATE TABLE IF NOT EXISTS calls (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    starter_sub TEXT NOT NULL,
    starter_name TEXT NOT NULL,
    mode TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    ended_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS calls_room ON calls(room_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS call_members (
    call_id TEXT NOT NULL,
    sub TEXT NOT NULL,
    name TEXT NOT NULL,
    status TEXT NOT NULL,
    invited_at INTEGER NOT NULL,
    joined_at INTEGER,
    last_seen INTEGER,
    PRIMARY KEY (call_id, sub)
  )`,
  `CREATE INDEX IF NOT EXISTS call_members_sub ON call_members(sub, status)`,
  `CREATE TABLE IF NOT EXISTS call_signals (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    call_id TEXT NOT NULL,
    from_sub TEXT NOT NULL,
    to_sub TEXT NOT NULL,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS call_signals_inbox ON call_signals(call_id, to_sub, seq)`,
]

const ready = new WeakMap<D1Database, Promise<void>>()

export function ensureSchema(db: D1Database): Promise<void> {
  let pending = ready.get(db)
  if (!pending) {
    pending = db
      .batch(schema.map((sql) => db.prepare(sql)))
      .then(async () => {
        // Existing local databases predate the language column on phrases.
        try {
          await db.prepare('ALTER TABLE phrases ADD COLUMN lang TEXT').run()
        } catch {
          // The column already exists on new databases.
        }
      })
      .catch((error) => {
        ready.delete(db)
        throw error
      })
    ready.set(db, pending)
  }
  return pending
}

/* ---------------------------------------------------------------- days ---- */

export function todayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

export function shiftDay(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

/** Consecutive active days ending today, or yesterday if today is still quiet. */
export function computeStreak(activeDays: string[], today: string): number {
  const active = new Set(activeDays)
  let cursor = today
  if (!active.has(cursor)) cursor = shiftDay(cursor, -1)
  let count = 0
  while (active.has(cursor)) {
    count += 1
    cursor = shiftDay(cursor, -1)
  }
  return count
}

/* ------------------------------------------------------------- profiles --- */

export type ProfileRow = {
  sub: string
  display_name: string
  known_lang: string
  learn_lang: string
  level: string
  goal: number
  xp: number
  created_at: number
}

export async function profileRow(
  db: D1Database,
  sub: string,
): Promise<ProfileRow | null> {
  return db
    .prepare(
      'SELECT sub, display_name, known_lang, learn_lang, level, goal, xp, created_at FROM profiles WHERE sub = ?',
    )
    .bind(sub)
    .first<ProfileRow>()
}

export async function loadProfile(
  db: D1Database,
  sub: string,
): Promise<Profile | null> {
  const row = await profileRow(db, sub)
  if (!row) return null
  const days = await db
    .prepare(
      'SELECT day FROM daily WHERE sub = ? AND flags > 0 ORDER BY day DESC LIMIT 400',
    )
    .bind(sub)
    .all<{ day: string }>()
  return {
    displayName: row.display_name,
    known: row.known_lang === 'es' ? 'es' : 'en',
    learning: row.learn_lang === 'es' ? 'es' : 'en',
    level: (['beginner', 'curious', 'confident'].includes(row.level)
      ? row.level
      : 'beginner') as Level,
    goal: row.goal,
    xp: row.xp,
    streak: computeStreak(
      days.results.map((day) => day.day),
      todayKey(),
    ),
    createdAt: row.created_at,
  }
}

/* ------------------------------------------------------------------ xp ---- */

export const XP: Record<DailyKind, number> = {
  word: 8,
  practice: 22,
  group: 12,
}

const FLAG: Record<DailyKind, number> = {
  word: 1,
  practice: 4,
  group: 8,
}

/** Marks a daily ritual done, once per day, and adds its XP. */
export async function award(
  db: D1Database,
  sub: string,
  kind: DailyKind,
): Promise<void> {
  const day = todayKey()
  await db
    .prepare(
      'INSERT INTO daily (sub, day, flags, xp, ai_calls) VALUES (?, ?, 0, 0, 0) ON CONFLICT(sub, day) DO NOTHING',
    )
    .bind(sub, day)
    .run()
  const row = await db
    .prepare('SELECT flags FROM daily WHERE sub = ? AND day = ?')
    .bind(sub, day)
    .first<{ flags: number }>()
  if (!row || row.flags & FLAG[kind]) return
  await db
    .prepare(
      'UPDATE daily SET flags = flags | ?, xp = xp + ? WHERE sub = ? AND day = ?',
    )
    .bind(FLAG[kind], XP[kind], sub, day)
    .run()
  await db
    .prepare('UPDATE profiles SET xp = xp + ? WHERE sub = ?')
    .bind(XP[kind], sub)
    .run()
}

/** Returns false when today's small AI allowance is spent. */
export async function spendAiCall(
  db: D1Database,
  sub: string,
  limit = 30,
): Promise<boolean> {
  const day = todayKey()
  await db
    .prepare(
      'INSERT INTO daily (sub, day, flags, xp, ai_calls) VALUES (?, ?, 0, 0, 0) ON CONFLICT(sub, day) DO NOTHING',
    )
    .bind(sub, day)
    .run()
  const row = await db
    .prepare('SELECT ai_calls FROM daily WHERE sub = ? AND day = ?')
    .bind(sub, day)
    .first<{ ai_calls: number }>()
  if (!row || row.ai_calls >= limit) return false
  await db
    .prepare('UPDATE daily SET ai_calls = ai_calls + 1 WHERE sub = ? AND day = ?')
    .bind(sub, day)
    .run()
  return true
}

/* ----------------------------------------------------------------- days --- */

export type DayRow = { day: string; xp: number; flags: number }

export const mapDay = (row: DayRow | null, day: string): DayLog =>
  row
    ? { day: row.day, xp: row.xp, flags: row.flags }
    : { day, xp: 0, flags: 0 }

export async function dayLog(
  db: D1Database,
  sub: string,
  day = todayKey(),
): Promise<DayLog> {
  const row = await db
    .prepare('SELECT day, xp, flags FROM daily WHERE sub = ? AND day = ?')
    .bind(sub, day)
    .first<DayRow>()
  return mapDay(row, day)
}

/** Oldest first, ending today, with quiet days filled in. */
export async function recentDays(
  db: D1Database,
  sub: string,
  count: number,
): Promise<DayLog[]> {
  const today = todayKey()
  const from = shiftDay(today, -(count - 1))
  const rows = await db
    .prepare('SELECT day, xp, flags FROM daily WHERE sub = ? AND day >= ?')
    .bind(sub, from)
    .all<DayRow>()
  const byDay = new Map(rows.results.map((row) => [row.day, row]))
  const days: DayLog[] = []
  for (let index = 0; index < count; index += 1) {
    const day = shiftDay(from, index)
    days.push(mapDay(byDay.get(day) ?? null, day))
  }
  return days
}

/* -------------------------------------------------------------- phrases --- */

export type PhraseRow = {
  id: string
  text: string
  translation: string
  lang: string | null
  source: string
  created_at: number
}

export const mapPhrase = (row: PhraseRow): Phrase => ({
  id: row.id,
  text: row.text,
  translation: row.translation,
  lang: row.lang === 'en' ? 'en' : 'es',
  source: row.source,
  createdAt: row.created_at,
})

export async function countPhrases(
  db: D1Database,
  sub: string,
): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM phrases WHERE owner_sub = ?')
    .bind(sub)
    .first<{ total: number }>()
  return row?.total ?? 0
}

/* ------------------------------------------------------------- practice --- */

export type SessionRow = {
  id: string
  scenario: string
  level: string
  created_at: number
  last_at: number
  exchanges: number
  preview: string | null
}

export const mapSession = (row: SessionRow): PracticeSession => ({
  id: row.id,
  scenario: row.scenario,
  level: (['beginner', 'curious', 'confident'].includes(row.level)
    ? row.level
    : 'beginner') as Level,
  createdAt: row.created_at,
  lastAt: row.last_at,
  exchanges: row.exchanges,
  preview: row.preview,
})

const SESSION_SELECT = `SELECT s.id, s.scenario, s.level, s.created_at, s.last_at,
  (SELECT COUNT(*) FROM messages m WHERE m.session_id = s.id AND m.role = 'user') AS exchanges,
  (SELECT m.content FROM messages m WHERE m.session_id = s.id AND m.role = 'coach' ORDER BY m.created_at DESC LIMIT 1) AS preview
  FROM sessions s`

export async function listSessions(
  db: D1Database,
  sub: string,
  limit = 12,
): Promise<PracticeSession[]> {
  const rows = await db
    .prepare(`${SESSION_SELECT} WHERE s.owner_sub = ? ORDER BY s.last_at DESC LIMIT ?`)
    .bind(sub, limit)
    .all<SessionRow>()
  return rows.results.map(mapSession)
}

export async function getSession(
  db: D1Database,
  sub: string,
  id: string,
): Promise<PracticeSession | null> {
  const row = await db
    .prepare(`${SESSION_SELECT} WHERE s.id = ? AND s.owner_sub = ?`)
    .bind(id, sub)
    .first<SessionRow>()
  return row ? mapSession(row) : null
}

export type MessageRow = {
  id: string
  role: string
  content: string
  gloss: string | null
  note: string | null
  source: string | null
  created_at: number
}

export const mapMessage = (row: MessageRow): ChatMessage => ({
  id: row.id,
  role: row.role === 'coach' ? 'coach' : 'user',
  content: row.content,
  gloss: row.gloss,
  note: row.note,
  source:
    row.source === 'ai' || row.source === 'coach' ? row.source : null,
  createdAt: row.created_at,
})

export async function sessionMessages(
  db: D1Database,
  sessionId: string,
  limit = 200,
): Promise<ChatMessage[]> {
  const rows = await db
    .prepare(
      'SELECT id, role, content, gloss, note, source, created_at FROM messages WHERE session_id = ? ORDER BY created_at ASC, id ASC LIMIT ?',
    )
    .bind(sessionId, limit)
    .all<MessageRow>()
  return rows.results.map(mapMessage)
}

/* --------------------------------------------------------------- groups --- */

export type RoomRow = {
  id: string
  code: string
  name: string
  host_sub: string
  scenario: string
  level: string
  created_at: number
  member_count: number
  last_call_at: number | null
}

export type RoomMemberRow = {
  sub: string
  name: string
  joined_at: number
  last_seen: number
}

const ROOM_SELECT = `SELECT r.id, r.code, r.name, r.host_sub, r.scenario, r.level, r.created_at,
  (SELECT COUNT(*) FROM room_members m WHERE m.room_id = r.id) AS member_count,
  (SELECT MAX(c.created_at) FROM calls c
    WHERE c.room_id = r.id AND EXISTS (
      SELECT 1 FROM call_members cm
      WHERE cm.call_id = c.id AND cm.joined_at IS NOT NULL AND cm.sub != c.starter_sub
    )) AS last_call_at
  FROM rooms r`

export async function roomStreak(
  db: D1Database,
  roomId: string,
): Promise<number> {
  const rows = await db
    .prepare(
      `SELECT DISTINCT date(c.created_at / 1000, 'unixepoch') AS day
       FROM calls c
       WHERE c.room_id = ? AND EXISTS (
         SELECT 1 FROM call_members cm
         WHERE cm.call_id = c.id AND cm.joined_at IS NOT NULL AND cm.sub != c.starter_sub
       )
       ORDER BY day DESC LIMIT 400`,
    )
    .bind(roomId)
    .all<{ day: string }>()
  return computeStreak(
    rows.results.map((row) => row.day),
    todayKey(),
  )
}

export async function groupSummary(
  db: D1Database,
  row: RoomRow,
  viewer: string,
): Promise<GroupSummary> {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    scenario: row.scenario,
    level: (['beginner', 'curious', 'confident'].includes(row.level)
      ? row.level
      : 'beginner') as Level,
    members: row.member_count,
    lastAt: row.last_call_at ?? row.created_at,
    streak: await roomStreak(db, row.id),
    isHost: row.host_sub === viewer,
  }
}

export async function listGroups(
  db: D1Database,
  viewer: string,
): Promise<GroupSummary[]> {
  const rows = await db
    .prepare(
      `${ROOM_SELECT} JOIN room_members me ON me.room_id = r.id AND me.sub = ?
       ORDER BY COALESCE(
         (SELECT MAX(c.created_at) FROM calls c
           WHERE c.room_id = r.id AND EXISTS (
             SELECT 1 FROM call_members cm
             WHERE cm.call_id = c.id AND cm.joined_at IS NOT NULL AND cm.sub != c.starter_sub
           )),
         r.created_at
       ) DESC
       LIMIT 24`,
    )
    .bind(viewer)
    .all<RoomRow>()
  const groups: GroupSummary[] = []
  for (const row of rows.results) {
    groups.push(await groupSummary(db, row, viewer))
  }
  return groups
}

export async function getRoom(
  db: D1Database,
  roomId: string,
  viewer: string,
): Promise<{ room: RoomRow; summary: GroupSummary } | null> {
  const room = await db
    .prepare(`${ROOM_SELECT} WHERE r.id = ?`)
    .bind(roomId)
    .first<RoomRow>()
  if (!room) return null
  return { room, summary: await groupSummary(db, room, viewer) }
}

export async function isMember(
  db: D1Database,
  roomId: string,
  sub: string,
): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS ok FROM room_members WHERE room_id = ? AND sub = ?')
    .bind(roomId, sub)
    .first<{ ok: number }>()
  return Boolean(row)
}

export async function roomMembers(
  db: D1Database,
  roomId: string,
): Promise<RoomMemberRow[]> {
  const rows = await db
    .prepare(
      'SELECT sub, name, joined_at, last_seen FROM room_members WHERE room_id = ? ORDER BY joined_at ASC',
    )
    .bind(roomId)
    .all<RoomMemberRow>()
  return rows.results
}

export async function memberStreak(
  db: D1Database,
  roomId: string,
  sub: string,
): Promise<number> {
  const rows = await db
    .prepare(
      `SELECT DISTINCT date(c.created_at / 1000, 'unixepoch') AS day
       FROM calls c
       JOIN call_members cm ON cm.call_id = c.id AND cm.sub = ? AND cm.joined_at IS NOT NULL
       WHERE c.room_id = ? AND EXISTS (
         SELECT 1 FROM call_members other
         WHERE other.call_id = c.id AND other.joined_at IS NOT NULL AND other.sub != c.starter_sub
       )
       ORDER BY day DESC LIMIT 400`,
    )
    .bind(sub, roomId)
    .all<{ day: string }>()
  return computeStreak(
    rows.results.map((row) => row.day),
    todayKey(),
  )
}

/** Remove a person's profile and everything attached to it. */
export async function resetUser(db: D1Database, sub: string): Promise<void> {
  const hosted = await db
    .prepare('SELECT id FROM rooms WHERE host_sub = ?')
    .bind(sub)
    .all<{ id: string }>()
  const statements: ReturnType<D1Database['prepare']>[] = []

  for (const room of hosted.results) {
    const next = await db
      .prepare(
        'SELECT sub FROM room_members WHERE room_id = ? AND sub != ? ORDER BY joined_at ASC LIMIT 1',
      )
      .bind(room.id, sub)
      .first<{ sub: string }>()
    if (next) {
      statements.push(
        db
          .prepare('UPDATE rooms SET host_sub = ? WHERE id = ?')
          .bind(next.sub, room.id),
      )
    } else {
      statements.push(
        db.prepare('DELETE FROM room_members WHERE room_id = ?').bind(room.id),
        db.prepare('DELETE FROM rooms WHERE id = ?').bind(room.id),
      )
    }
  }

  statements.push(
    db.prepare('DELETE FROM call_signals WHERE from_sub = ? OR to_sub = ?').bind(sub, sub),
    db
      .prepare('DELETE FROM call_signals WHERE call_id IN (SELECT id FROM calls WHERE starter_sub = ?)')
      .bind(sub),
    db
      .prepare('DELETE FROM call_members WHERE call_id IN (SELECT id FROM calls WHERE starter_sub = ?)')
      .bind(sub),
    db.prepare('DELETE FROM calls WHERE starter_sub = ?').bind(sub),
    db.prepare('DELETE FROM call_members WHERE sub = ?').bind(sub),
    db.prepare('DELETE FROM messages WHERE owner_sub = ?').bind(sub),
    db.prepare('DELETE FROM sessions WHERE owner_sub = ?').bind(sub),
    db.prepare('DELETE FROM phrases WHERE owner_sub = ?').bind(sub),
    db.prepare('DELETE FROM daily WHERE sub = ?').bind(sub),
    db.prepare('DELETE FROM room_members WHERE sub = ?').bind(sub),
    db.prepare('DELETE FROM profiles WHERE sub = ?').bind(sub),
  )
  await db.batch(statements)
}

export async function uniqueRoomCode(db: D1Database): Promise<string> {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    let code = ''
    for (const byte of bytes) code += alphabet[byte % alphabet.length]
    const taken = await db
      .prepare('SELECT 1 AS ok FROM rooms WHERE code = ?')
      .bind(code)
      .first<{ ok: number }>()
    if (!taken) return code
  }
  return `G${Date.now().toString(36).toUpperCase().slice(-5)}`
}
