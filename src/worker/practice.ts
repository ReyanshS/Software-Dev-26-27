import { Hono } from 'hono'
import { SCENARIOS } from '../shared/content'
import {
  COACH_ASIDES,
  detectIntent,
  inlineNote,
  normalize,
  type CoachLine,
} from '../shared/lens'
import type { ChatMessage, Lang } from '../shared/types'
import { aiEnabled, practiceReply } from './ai'
import type { AppContext } from './context'
import {
  award,
  getSession,
  listSessions,
  loadProfile,
  profileRow,
  sessionMessages,
  spendAiCall,
} from './db'
import { asLevel, clean, isLevel, readBody } from './util'

export const practiceRoutes = new Hono<AppContext>()

const scenarioOf = (id: string) =>
  SCENARIOS.find((scenario) => scenario.id === id) ?? SCENARIOS[0]

function achievedFor(
  scenarioId: string,
  learning: Lang,
  texts: string[],
): string[] {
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
  if (intent === 'greet' || intent === 'thanks' || intent === 'bye') {
    return COACH_ASIDES[learning][intent]
  }
  if (intent === 'price') return side.ask
  if (intent === 'question') return COACH_ASIDES[learning].question
  return side.coach[coachTurns % side.coach.length]
}

practiceRoutes.get('/api/practice', async (c) => {
  const sessions = await listSessions(c.get('db'), c.get('user').sub)
  return c.json({ sessions })
})

practiceRoutes.post('/api/practice', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const profile = await profileRow(db, sub)
  const body = await readBody(c)
  if (!profile || !body) return c.json({ error: 'Choose a scene first.' }, 400)
  const requested =
    typeof body.scenario === 'string' ? body.scenario : ''
  const scenario = SCENARIOS.find((item) => item.id === requested)
  if (!scenario) return c.json({ error: 'That scene is not available.' }, 400)
  const learning: Lang = profile.learn_lang === 'es' ? 'es' : 'en'
  const level = isLevel(body.level) ? body.level : asLevel(profile.level)
  const now = Date.now()
  const id = crypto.randomUUID()
  const openerId = crypto.randomUUID()
  const opener = scenario[learning].opener
  await db
    .prepare(
      'INSERT INTO sessions (id, owner_sub, scenario, level, created_at, last_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .bind(id, sub, scenario.id, level, now, now)
    .run()
  await db
    .prepare(
      'INSERT INTO messages (id, session_id, owner_sub, role, content, gloss, note, source, created_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)',
    )
    .bind(openerId, id, sub, 'coach', opener.text, opener.gloss, 'coach', now)
    .run()
  const session = await getSession(db, sub, id)
  if (!session) return c.json({ error: 'Couldn’t create the scene. Try again.' }, 500)
  return c.json(
    {
      session,
      messages: [
        {
          id: openerId,
          role: 'coach' as const,
          content: opener.text,
          gloss: opener.gloss,
          note: null,
          source: 'coach' as const,
          createdAt: now,
        },
      ],
      achieved: [],
    },
    201,
  )
})

practiceRoutes.get('/api/practice/:id', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const session = await getSession(db, sub, c.req.param('id'))
  if (!session) return c.json({ error: 'That scene has gone quiet.' }, 404)
  const profile = await profileRow(db, sub)
  const learning: Lang = profile?.learn_lang === 'es' ? 'es' : 'en'
  const messages = await sessionMessages(db, session.id)
  const achieved = achievedFor(
    session.scenario,
    learning,
    messages.filter((message) => message.role === 'user').map((m) => m.content),
  )
  return c.json({ session, messages, achieved })
})

practiceRoutes.post('/api/practice/:id/messages', async (c) => {
  const db = c.get('db')
  const sub = c.get('user').sub
  const body = await readBody(c)
  const content = body ? clean(body.content, 600) : null
  if (!content)
    return c.json({ error: 'Say one or two lines, up to 600 characters.' }, 400)
  const session = await getSession(db, sub, c.req.param('id'))
  const profile = await profileRow(db, sub)
  if (!session || !profile)
    return c.json({ error: 'That scene doesn’t exist.' }, 404)
  const learning: Lang = profile.learn_lang === 'es' ? 'es' : 'en'
  const known: Lang = learning === 'es' ? 'en' : 'es'
  const now = Date.now()
  const note = inlineNote(content, learning)
  const useAi = body?.useAi === true
  const userRowId = crypto.randomUUID()
  await db
    .prepare(
      'INSERT INTO messages (id, session_id, owner_sub, role, content, gloss, note, source, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL, ?)',
    )
    .bind(
      userRowId,
      session.id,
      sub,
      'user',
      content,
      note ? `${note.title}: ${note.example}` : null,
      now,
    )
    .run()

  const history = await sessionMessages(db, session.id, 200)
  const coachTurns = history.filter((message) => message.role === 'coach').length
  let reply: CoachLine | null = null
  let source: 'ai' | 'coach' = 'coach'
  if (useAi && aiEnabled(c.env) && (await spendAiCall(db, sub))) {
    reply = await practiceReply(c.env, {
      persona: scenarioOf(session.scenario).persona,
      target: learning,
      known,
      level: session.level,
      history: history.slice(-10).map((message) => ({
        role: message.role === 'coach' ? ('assistant' as const) : ('user' as const),
        content: message.content,
      })),
    })
    if (reply) source = 'ai'
  }
  if (!reply) {
    reply = guidedReply(session.scenario, learning, content, coachTurns)
    source = 'coach'
  }

  const coachRowId = crypto.randomUUID()
  const coachAt = now + 1
  await db
    .prepare(
      'INSERT INTO messages (id, session_id, owner_sub, role, content, gloss, note, source, created_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)',
    )
    .bind(
      coachRowId,
      session.id,
      sub,
      'coach',
      reply.text,
      reply.gloss,
      source,
      coachAt,
    )
    .run()
  await db
    .prepare('UPDATE sessions SET last_at = ? WHERE id = ? AND owner_sub = ?')
    .bind(coachAt, session.id, sub)
    .run()
  await award(db, sub, 'practice')

  const all = await sessionMessages(db, session.id, 200)
  const achieved = achievedFor(
    session.scenario,
    learning,
    all.filter((message) => message.role === 'user').map((m) => m.content),
  )
  const userMessage: ChatMessage = {
    id: userRowId,
    role: 'user',
    content,
    gloss: null,
    note: note ? `${note.title}: ${note.example}` : null,
    source: null,
    createdAt: now,
  }
  const coachMessage: ChatMessage = {
    id: coachRowId,
    role: 'coach',
    content: reply.text,
    gloss: reply.gloss,
    note: null,
    source,
    createdAt: coachAt,
  }
  return c.json({
    messages: [userMessage, coachMessage],
    achieved,
    source,
    profile: await loadProfile(db, sub),
  })
})

