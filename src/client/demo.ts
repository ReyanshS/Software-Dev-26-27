import { PROMPTS, SCENARIOS, dailyIndex } from '../shared/content'
import {
  COACH_ASIDES,
  detectIntent,
  inlineNote,
  normalize,
  type CoachLine,
} from '../shared/lens'
import type {
  ChatMessage,
  Dashboard,
  DayLog,
  GroupDetail,
  GroupMember,
  GroupSummary,
  Lang,
  Level,
  Phrase,
  PracticeDetail,
  PracticeSession,
  Profile,
  Progress,
  Session,
} from '../shared/types'

/**
 * Browser-only fallback for the Vercel preview build. It deliberately keeps
 * everything in localStorage: there is no server, auth, database or call
 * signaling in this mode. The hosted backend can replace this later.
 */

const STORAGE_KEY = 'grasp:vercel-preview:v1'
const DEMO_USER = { sub: 'vercel-preview', name: 'Friend' } as const

const XP = { word: 8, practice: 22, group: 12 } as const
const FLAG = { word: 1, practice: 4, group: 8 } as const

type StoredSession = { session: PracticeSession; messages: ChatMessage[] }
type StoredRoom = {
  summary: GroupSummary
  members: GroupMember[]
  prompt: number
}
type Store = {
  profile: Profile | null
  phrases: Phrase[]
  sessions: StoredSession[]
  groups: StoredRoom[]
  days: Record<string, DayLog>
}
type Body = Record<string, unknown>
type DemoOptions = { method?: string; json?: unknown }

const emptyStore = (): Store => ({
  profile: null,
  phrases: [],
  sessions: [],
  groups: [],
  days: {},
})

let memory: string | null = null

type StorageLike = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

function browserStorage(): StorageLike | null {
  try {
    return (
      (globalThis as typeof globalThis & { localStorage?: StorageLike })
        .localStorage ?? null
    )
  } catch {
    // Private browsing can reject storage. The in-memory copy still works.
    return null
  }
}

function readStore(): Store {
  let raw = memory
  try {
    raw = browserStorage()?.getItem(STORAGE_KEY) ?? raw
  } catch {
    // Private browsing can reject storage. The in-memory copy still works.
  }
  if (!raw) return emptyStore()
  try {
    const parsed = JSON.parse(raw) as Partial<Store>
    return {
      profile: parsed.profile ?? null,
      phrases: Array.isArray(parsed.phrases) ? parsed.phrases : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      days:
        parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
    }
  } catch {
    return emptyStore()
  }
}

function writeStore(store: Store) {
  memory = JSON.stringify(store)
  try {
    browserStorage()?.setItem(STORAGE_KEY, memory)
  } catch {
    // The in-memory copy keeps the current tab usable.
  }
}

function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  return value.trim().slice(0, max) || null
}

function asLang(value: unknown): Lang | null {
  return value === 'en' || value === 'es' ? value : null
}

function asLevel(value: unknown, fallback: Level): Level {
  return value === 'beginner' || value === 'curious' || value === 'confident'
    ? value
    : fallback
}

function asGoal(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(5, Math.min(30, Math.round(value)))
    : fallback
}

function todayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10)
}

function shiftDay(day: string, delta: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}

function computeStreak(activeDays: string[], today: string): number {
  const active = new Set(activeDays)
  let cursor = active.has(today) ? today : shiftDay(today, -1)
  let count = 0
  while (active.has(cursor)) {
    count += 1
    cursor = shiftDay(cursor, -1)
  }
  return count
}

function profileView(store: Store): Profile | null {
  if (!store.profile) return null
  const active = Object.values(store.days)
    .filter((day) => day.flags > 0)
    .map((day) => day.day)
  return {
    ...store.profile,
    streak: computeStreak(active, todayKey()),
  }
}

function requireProfile(store: Store): Profile {
  if (!store.profile) throw new Error('Finish setting up your path first.')
  return store.profile
}

function dayLog(store: Store, day = todayKey()): DayLog {
  return store.days[day] ?? { day, xp: 0, flags: 0 }
}

function recentDays(store: Store, count: number): DayLog[] {
  const today = todayKey()
  const from = shiftDay(today, -(count - 1))
  const days: DayLog[] = []
  for (let index = 0; index < count; index += 1) {
    const day = shiftDay(from, index)
    days.push(dayLog(store, day))
  }
  return days
}

function award(store: Store, kind: keyof typeof XP) {
  const profile = requireProfile(store)
  const day = todayKey()
  const current = store.days[day] ?? { day, xp: 0, flags: 0 }
  if (current.flags & FLAG[kind]) return
  store.days[day] = {
    day,
    flags: current.flags | FLAG[kind],
    xp: current.xp + XP[kind],
  }
  store.profile = { ...profile, xp: profile.xp + XP[kind] }
}

function scenarioOf(id: string) {
  return SCENARIOS.find((scenario) => scenario.id === id) ?? SCENARIOS[0]
}

function achievedFor(scenarioId: string, learning: Lang, texts: string[]): string[] {
  const scenario = scenarioOf(scenarioId)
  const combined = normalize(texts.join(' '))
  return scenario[learning].goals
    .filter((goal) => goal.keys.some((key) => combined.includes(normalize(key))))
    .map((goal) => goal.label)
}

function guidedReply(
  scenarioId: string,
  learning: Lang,
  content: string,
  coachTurns: number,
): CoachLine {
  const side = scenarioOf(scenarioId)[learning]
  const intent = detectIntent(content)
  if (intent === 'greet' || intent === 'thanks' || intent === 'bye')
    return COACH_ASIDES[learning][intent]
  if (intent === 'price') return side.ask
  if (intent === 'question') return COACH_ASIDES[learning].question
  return side.coach[coachTurns % side.coach.length]
}

function sessionView(stored: StoredSession): PracticeSession {
  const exchanges = stored.messages.filter((message) => message.role === 'user').length
  const lastCoach = [...stored.messages]
    .reverse()
    .find((message) => message.role === 'coach')
  return {
    ...stored.session,
    exchanges,
    preview: lastCoach?.content ?? stored.session.preview,
  }
}

function findSession(store: Store, id: string): StoredSession | undefined {
  return store.sessions.find((entry) => entry.session.id === id)
}

function findRoom(store: Store, id: string): StoredRoom | undefined {
  return store.groups.find((room) => room.summary.id === id)
}

function groupFor(store: Store, room: StoredRoom): GroupSummary {
  const profile = requireProfile(store)
  return {
    ...room.summary,
    members: room.members.length,
    lastAt: room.summary.lastAt,
    streak: room.summary.streak,
    isHost: room.members.some((member) => member.sub === DEMO_USER.sub && member.isHost),
  }
}

function membersFor(store: Store, room: StoredRoom): GroupMember[] {
  const profile = requireProfile(store)
  return room.members.map((member) =>
    member.sub === DEMO_USER.sub
      ? {
          ...member,
          name: profile.displayName,
          isHost: true,
          you: true,
        }
      : { ...member, you: false },
  )
}

function groupDetail(store: Store, room: StoredRoom): GroupDetail {
  return {
    group: groupFor(store, room),
    members: membersFor(store, room),
    prompt: room.prompt,
    memberStreak: 0,
  }
}

function roomCode(store: Store): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const bytes = crypto.getRandomValues(new Uint8Array(6))
    let code = ''
    for (const byte of bytes) code += alphabet[byte % alphabet.length]
    if (!store.groups.some((room) => room.summary.code === code)) return code
  }
  return `G${Date.now().toString(36).toUpperCase().slice(-5)}`
}

function sessionPayload(store: Store): Session {
  return {
    user: {
      sub: DEMO_USER.sub,
      name: store.profile?.displayName ?? DEMO_USER.name,
    },
    mode: 'local',
    database: true,
    ai: false,
  }
}

function dashboardPayload(store: Store): Dashboard {
  const profile = profileView(store)
  if (!profile) throw new Error('Finish setting up your path first.')
  return {
    profile,
    today: dayLog(store),
    week: recentDays(store, 7),
    phraseCount: store.phrases.length,
    practiceCount: store.sessions.length,
    sessions: [...store.sessions]
      .sort((left, right) => right.session.lastAt - left.session.lastAt)
      .slice(0, 3)
      .map(sessionView),
    groups: [...store.groups]
      .sort((left, right) => right.summary.lastAt - left.summary.lastAt)
      .map((room) => groupFor(store, room)),
    phrases: [...store.phrases]
      .sort((left, right) => right.createdAt - left.createdAt)
      .slice(0, 6),
  }
}

function progressPayload(store: Store): Progress {
  const profile = profileView(store)
  if (!profile) throw new Error('Finish setting up your path first.')
  const messages = store.sessions.flatMap((entry) => entry.messages)
  return {
    profile,
    days: recentDays(store, 35),
    phraseCount: store.phrases.length,
    callCount: 0,
    sessionCount: store.sessions.length,
    groupCount: store.groups.length,
    exchanges: messages.filter(
      (message) => message.role === 'user' && message.content.trim(),
    ).length,
  }
}

/** Explicit reset is useful for a preview build and for local testing. */
export function resetPreview() {
  writeStore(emptyStore())
}

export async function demoApi<T>(
  path: string,
  options: DemoOptions = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const url = new URL(path, 'https://grasp-preview.local')
  const pathname = url.pathname
  const body = (options.json ?? {}) as Body
  const store = readStore()

  const reply = (value: unknown) => value as T

  if (pathname === '/api/health' && method === 'GET') {
    return reply({ ok: true })
  }

  if (pathname === '/api/session' && method === 'GET') {
    return reply(sessionPayload(store))
  }

  if (pathname === '/api/profile') {
    if (method === 'GET') return reply({ profile: profileView(store) })

    if (method === 'DELETE') {
      resetPreview()
      return reply({ ok: true })
    }

    if (method === 'POST') {
      const known = asLang(body.known)
      const learning = asLang(body.learning)
      if (!known || !learning || known === learning)
        throw new Error('Pick two different languages.')
      const existing = store.profile
      const displayName = clean(body.displayName, 40) ?? 'Friend'
      const level = asLevel(body.level, existing?.level ?? 'beginner')
      const goal = asGoal(body.goal, existing?.goal ?? 10)
      const languagesChanged =
        Boolean(existing) &&
        (existing!.known !== known || existing!.learning !== learning)
      store.profile = {
        displayName,
        known,
        learning,
        level,
        goal,
        xp: existing?.xp ?? 0,
        streak: existing?.streak ?? 0,
        createdAt: existing?.createdAt ?? Date.now(),
      }
      if (languagesChanged) store.sessions = []
      store.groups = store.groups.map((room) => ({
        ...room,
        members: room.members.map((member) =>
          member.sub === DEMO_USER.sub ? { ...member, name: displayName } : member,
        ),
      }))
      writeStore(store)
      return reply({ profile: profileView(store) })
    }

    if (method === 'PATCH') {
      const existing = requireProfile(store)
      let known = existing.known
      let learning = existing.learning
      if ('known' in body) {
        const value = asLang(body.known)
        if (!value) throw new Error('Pick one of the two languages.')
        known = value
      }
      if ('learning' in body) {
        const value = asLang(body.learning)
        if (!value) throw new Error('Pick one of the two languages.')
        learning = value
      }
      if (known === learning) throw new Error('Pick two different languages.')
      const displayName =
        'displayName' in body
          ? clean(body.displayName, 40) ?? 'Friend'
          : existing.displayName
      const level = asLevel(body.level, existing.level)
      const goal = asGoal(body.goal, existing.goal)
      const languagesChanged =
        known !== existing.known || learning !== existing.learning
      store.profile = {
        ...existing,
        displayName,
        known,
        learning,
        level,
        goal,
      }
      if (languagesChanged) store.sessions = []
      store.groups = store.groups.map((room) => ({
        ...room,
        members: room.members.map((member) =>
          member.sub === DEMO_USER.sub ? { ...member, name: displayName } : member,
        ),
      }))
      writeStore(store)
      return reply({ profile: profileView(store) })
    }
  }

  if (pathname === '/api/dashboard' && method === 'GET') {
    return reply(dashboardPayload(store))
  }

  if (pathname === '/api/progress' && method === 'GET') {
    return reply(progressPayload(store))
  }

  if (pathname === '/api/daily/complete' && method === 'POST') {
    if (body.kind !== 'word') throw new Error('Unknown daily ritual.')
    const profile = profileView(store)
    if (!profile) throw new Error('Finish setting up your path first.')
    award(store, 'word')
    writeStore(store)
    return reply({ profile: profileView(store), today: dayLog(store) })
  }

  if (pathname === '/api/phrases') {
    if (method === 'GET') {
      return reply({
        phrases: [...store.phrases].sort(
          (left, right) => right.createdAt - left.createdAt,
        ),
      })
    }
    if (method === 'POST') {
      const profile = requireProfile(store)
      const text = clean(body.text, 200)
      const translation = clean(body.translation, 300)
      if (!text || !translation)
        throw new Error('Add the phrase and its translation.')
      const phrase: Phrase = {
        id: crypto.randomUUID(),
        text,
        translation,
        lang: profile.learning,
        source: clean(body.source, 24) ?? 'manual',
        createdAt: Date.now(),
      }
      store.phrases.unshift(phrase)
      writeStore(store)
      return reply({ phrase })
    }
  }

  const phraseMatch = /^\/api\/phrases\/([^/]+)$/.exec(pathname)
  if (phraseMatch && method === 'DELETE') {
    const id = decodeURIComponent(phraseMatch[1])
    store.phrases = store.phrases.filter((phrase) => phrase.id !== id)
    writeStore(store)
    return reply({ ok: true })
  }

  if (pathname === '/api/practice') {
    if (method === 'GET') {
      return reply({
        sessions: [...store.sessions]
          .sort((left, right) => right.session.lastAt - left.session.lastAt)
          .map(sessionView),
      })
    }
    if (method === 'POST') {
      const profile = requireProfile(store)
      const scenario = SCENARIOS.find(
        (item) =>
          item.id ===
          (typeof body.scenario === 'string' ? body.scenario : ''),
      )
      if (!scenario) throw new Error('That scene is not available.')
      const level = asLevel(body.level, profile.level)
      const now = Date.now()
      const session: PracticeSession = {
        id: crypto.randomUUID(),
        scenario: scenario.id,
        level,
        createdAt: now,
        lastAt: now,
        exchanges: 0,
        preview: scenario[profile.learning].opener.text,
      }
      const opener: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'coach',
        content: scenario[profile.learning].opener.text,
        gloss: scenario[profile.learning].opener.gloss,
        note: null,
        source: 'coach',
        createdAt: now,
      }
      store.sessions.unshift({ session, messages: [opener] })
      writeStore(store)
      return reply({
        session,
        messages: [opener],
        achieved: [],
      })
    }
  }

  const practiceMessagesMatch =
    /^\/api\/practice\/([^/]+)\/messages$/.exec(pathname)
  if (practiceMessagesMatch && method === 'POST') {
    const id = decodeURIComponent(practiceMessagesMatch[1])
    const entry = findSession(store, id)
    if (!entry) throw new Error('That scene doesn’t exist.')
    const profile = requireProfile(store)
    const content = clean(body.content, 600)
    if (!content)
      throw new Error('Say one or two lines, up to 600 characters.')
    const learning = profile.learning
    const note = inlineNote(content, learning)
    const now = Date.now()
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      gloss: null,
      note: note ? `${note.title}: ${note.example}` : null,
      source: null,
      createdAt: now,
    }
    const coachTurns = entry.messages.filter(
      (message) => message.role === 'coach',
    ).length
    const replyLine = guidedReply(entry.session.scenario, learning, content, coachTurns)
    const coachMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'coach',
      content: replyLine.text,
      gloss: replyLine.gloss,
      note: null,
      source: 'coach',
      createdAt: now + 1,
    }
    entry.messages.push(userMessage, coachMessage)
    entry.session = {
      ...entry.session,
      lastAt: now + 1,
      exchanges: entry.messages.filter((message) => message.role === 'user').length,
      preview: replyLine.text,
    }
    award(store, 'practice')
    writeStore(store)
    return reply({
      messages: [userMessage, coachMessage],
      achieved: achievedFor(
        entry.session.scenario,
        learning,
        entry.messages
          .filter((message) => message.role === 'user')
          .map((message) => message.content),
      ),
      source: 'coach' as const,
      profile: profileView(store),
    })
  }

  const practiceMatch = /^\/api\/practice\/([^/]+)$/.exec(pathname)
  if (practiceMatch && method === 'GET') {
    const id = decodeURIComponent(practiceMatch[1])
    const entry = findSession(store, id)
    if (!entry) throw new Error('That scene has gone quiet.')
    const profile = requireProfile(store)
    return reply({
      session: sessionView(entry),
      messages: entry.messages,
      achieved: achievedFor(
        entry.session.scenario,
        profile.learning,
        entry.messages
          .filter((message) => message.role === 'user')
          .map((message) => message.content),
      ),
    })
  }

  if (pathname === '/api/groups') {
    if (method === 'GET') {
      return reply({
        groups: [...store.groups]
          .sort((left, right) => right.summary.lastAt - left.summary.lastAt)
          .map((room) => groupFor(store, room)),
      })
    }
    if (method === 'POST') {
      const profile = requireProfile(store)
      const name = clean(body.name, 40)
      const scenario = SCENARIOS.find(
        (item) => item.id === (typeof body.scenario === 'string' ? body.scenario : ''),
      )
      if (!name) throw new Error('Give the room a name people will recognise.')
      if (!scenario) throw new Error('Pick a scene for the room.')
      const now = Date.now()
      const id = crypto.randomUUID()
      const code = roomCode(store)
      const summary: GroupSummary = {
        id,
        name,
        code,
        scenario: scenario.id,
        level: asLevel(body.level, profile.level),
        members: 1,
        lastAt: now,
        streak: 0,
        isHost: true,
      }
      store.groups.unshift({
        summary,
        members: [
          {
            sub: DEMO_USER.sub,
            name: profile.displayName,
            isHost: true,
            you: true,
            lastSeen: now,
          },
        ],
        prompt: dailyIndex(todayKey(), PROMPTS.length, SCENARIOS.indexOf(scenario) + 1),
      })
      writeStore(store)
      return reply({ group: summary })
    }
  }

  if (pathname === '/api/groups/join' && method === 'POST') {
    requireProfile(store)
    const code = clean(body.code, 12)?.toUpperCase().replace(/\s+/g, '') ?? ''
    const room = store.groups.find((entry) => entry.summary.code === code)
    if (!room)
      throw new Error('No room matches that code yet. Check the letters and try again.')
    return reply({ group: groupFor(store, room) })
  }

  const groupCallMatch = /^\/api\/groups\/([^/]+)\/call$/.exec(pathname)
  if (groupCallMatch && method === 'GET') {
    const id = decodeURIComponent(groupCallMatch[1])
    if (!findRoom(store, id)) throw new Error('Join this room with its code first.')
    return reply({ call: null })
  }

  const groupCallsMatch = /^\/api\/groups\/([^/]+)\/calls$/.exec(pathname)
  if (groupCallsMatch && method === 'POST') {
    throw new Error('Live calls need the hosted backend. This preview is single-user.')
  }

  const groupLeaveMatch = /^\/api\/groups\/([^/]+)\/leave$/.exec(pathname)
  if (groupLeaveMatch && method === 'POST') {
    const id = decodeURIComponent(groupLeaveMatch[1])
    store.groups = store.groups.filter((room) => room.summary.id !== id)
    writeStore(store)
    return reply({ ok: true })
  }

  const groupMatch = /^\/api\/groups\/([^/]+)$/.exec(pathname)
  if (groupMatch && method === 'GET') {
    const id = decodeURIComponent(groupMatch[1])
    const room = findRoom(store, id)
    if (!room) throw new Error('That room has closed.')
    return reply(groupDetail(store, room))
  }

  if (pathname.startsWith('/api/calls/')) {
    throw new Error('Live calls need the hosted backend. This preview is single-user.')
  }

  throw new Error('Endpoint not found.')
}