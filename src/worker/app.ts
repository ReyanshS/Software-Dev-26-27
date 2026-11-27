import { isSameOriginRequest } from '@freebuff/auth'
import type { FreebuffUser } from '@freebuff/auth'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import type { Lang } from '../shared/types'
import { aiEnabled } from './ai'
import { callRoutes } from './calls'
import { appOrigin, currentUser, isLocalPreview, type Env } from './auth'
import type { AppContext } from './context'
import {
  award,
  countPhrases,
  dayLog,
  ensureSchema,
  listGroups,
  listSessions,
  loadProfile,
  mapPhrase,
  profileRow,
  recentDays,
  resetUser,
  type PhraseRow,
} from './db'
import { groupRoutes } from './groups'
import { practiceRoutes } from './practice'
import { asLevel, clean, integer, isLevel, oneOf, readBody } from './util'

type Authenticate = (request: Request, env: Env) => Promise<FreebuffUser | null>

const LANGS = ['en', 'es'] as const
const DAILY = ['word'] as const

/** Tests inject identities; production always uses the Freebuff SDK. */
export function createApp(authenticate: Authenticate = currentUser) {
  const app = new Hono<AppContext>()

  app.get('/api/health', (c) => c.json({ ok: true }))

  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store')
    await next()
  })
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 64 * 1024,
      onError: (c) => c.json({ error: 'That request is too large.' }, 413),
    }),
  )

  app.get('/api/session', async (c) =>
    c.json({
      user: await authenticate(c.req.raw, c.env),
      mode: isLocalPreview(c.req.raw, c.env)
        ? 'local'
        : c.env.FREEBUFF_CLIENT_ID && c.env.APP_ORIGIN
          ? 'freebuff'
          : 'setup',
      database: Boolean(c.env.DB),
      ai: aiEnabled(c.env),
    }),
  )

  // Everything below needs a person, a same-origin mutation and a database.
  app.use('/api/*', async (c, next) => {
    const user = await authenticate(c.req.raw, c.env)
    if (!user) return c.json({ error: 'Sign in to keep your progress.' }, 401)
    if (!['GET', 'HEAD'].includes(c.req.method)) {
      const origin = appOrigin(c.req.raw, c.env)
      if (!origin || !isSameOriginRequest(c.req.raw, origin))
        return c.json({ error: 'Cross-origin request refused.' }, 403)
    }
    if (!c.env.DB)
      return c.json(
        { error: 'This app is still being set up. Please try again later.' },
        503,
      )
    await ensureSchema(c.env.DB)
    c.set('user', user)
    c.set('db', c.env.DB)
    await next()
  })

  app.get('/api/profile', async (c) => {
    return c.json({ profile: await loadProfile(c.get('db'), c.get('user').sub) })
  })

  app.post('/api/profile', async (c) => {
    const body = await readBody(c)
    if (!body) return c.json({ error: 'Choose your two languages first.' }, 400)
    const known = oneOf(body.known, LANGS)
    const learning = oneOf(body.learning, LANGS)
    if (!known || !learning || known === learning)
      return c.json({ error: 'Pick two different languages.' }, 400)
    const displayName = clean(body.displayName, 40) ?? 'Friend'
    const level = asLevel(body.level)
    const goal = integer(body.goal, 5, 30) ?? 10
    const db = c.get('db')
    const sub = c.get('user').sub
    const now = Date.now()
    const existing = await profileRow(db, sub)
    if (existing) {
      await db
        .prepare(
          'UPDATE profiles SET display_name = ?, known_lang = ?, learn_lang = ?, level = ?, goal = ? WHERE sub = ?',
        )
        .bind(displayName, known, learning, level, goal, sub)
        .run()
    } else {
      await db
        .prepare(
          'INSERT INTO profiles (sub, display_name, known_lang, learn_lang, level, goal, xp, onboarded_at, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)',
        )
        .bind(sub, displayName, known, learning, level, goal, now, now)
        .run()
    }
    return c.json({ profile: await loadProfile(db, sub) })
  })

  app.patch('/api/profile', async (c) => {
    const db = c.get('db')
    const sub = c.get('user').sub
    const existing = await profileRow(db, sub)
    const body = await readBody(c)
    if (!existing) return c.json({ error: 'Set up your path first.' }, 409)
    if (!body) return c.json({ error: 'Nothing to change.' }, 400)
    let known = existing.known_lang
    let learning = existing.learn_lang
    if ('known' in body) {
      const value = oneOf(body.known, LANGS)
      if (!value) return c.json({ error: 'Pick one of the two languages.' }, 400)
      known = value
    }
    if ('learning' in body) {
      const value = oneOf(body.learning, LANGS)
      if (!value) return c.json({ error: 'Pick one of the two languages.' }, 400)
      learning = value
    }
    if (known === learning)
      return c.json({ error: 'Pick two different languages.' }, 400)
    const languagesChanged =
      known !== existing.known_lang || learning !== existing.learn_lang
    let displayName = existing.display_name
    if ('displayName' in body) {
      const value = clean(body.displayName, 40)
      if (!value) return c.json({ error: 'Add a name people can say.' }, 400)
      displayName = value
    }
    let level = existing.level
    if ('level' in body) {
      if (!isLevel(body.level))
        return c.json({ error: 'Choose one of the three levels.' }, 400)
      level = body.level
    }
    let goal = existing.goal
    if ('goal' in body) {
      const value = integer(body.goal, 5, 30)
      if (!value) return c.json({ error: 'Choose a daily goal between 5 and 30 minutes.' }, 400)
      goal = value
    }
    await db
      .prepare(
        'UPDATE profiles SET display_name = ?, known_lang = ?, learn_lang = ?, level = ?, goal = ? WHERE sub = ?',
      )
      .bind(displayName, known, learning, level, goal, sub)
      .run()
    if (languagesChanged) {
      // Scenes and their coach replies belong to the old learning language.
      await db.prepare('DELETE FROM messages WHERE owner_sub = ?').bind(sub).run()
      await db.prepare('DELETE FROM sessions WHERE owner_sub = ?').bind(sub).run()
    }
    if (displayName !== existing.display_name) {
      await db
        .prepare('UPDATE room_members SET name = ? WHERE sub = ?')
        .bind(displayName, sub)
        .run()
      await db
        .prepare(
          "UPDATE call_members SET name = ? WHERE sub = ? AND status IN ('invited', 'joined')",
        )
        .bind(displayName, sub)
        .run()
    }
    return c.json({ profile: await loadProfile(db, sub) })
  })

  app.delete('/api/profile', async (c) => {
    await resetUser(c.get('db'), c.get('user').sub)
    return c.json({ ok: true })
  })

  app.get('/api/dashboard', async (c) => {
    const db = c.get('db')
    const sub = c.get('user').sub
    const profile = await loadProfile(db, sub)
    if (!profile)
      return c.json({ error: 'Finish setting up your path first.' }, 409)
    const [today, week, phraseCount, sessions, groups, phraseRows, practice] =
      await Promise.all([
        dayLog(db, sub),
        recentDays(db, sub, 7),
        countPhrases(db, sub),
        listSessions(db, sub, 3),
        listGroups(db, sub),
        db
          .prepare(
            'SELECT id, text, translation, lang, source, created_at FROM phrases WHERE owner_sub = ? ORDER BY created_at DESC, id DESC LIMIT 6',
          )
          .bind(sub)
          .all<PhraseRow>(),
        db
          .prepare('SELECT COUNT(*) AS total FROM sessions WHERE owner_sub = ?')
          .bind(sub)
          .first<{ total: number }>(),
      ])
    return c.json({
      profile,
      today,
      week,
      phraseCount,
      practiceCount: practice?.total ?? 0,
      sessions,
      groups,
      phrases: phraseRows.results.map(mapPhrase),
    })
  })

  app.post('/api/daily/complete', async (c) => {
    const db = c.get('db')
    const sub = c.get('user').sub
    const body = await readBody(c)
    const kind = body ? oneOf(body.kind, DAILY) : null
    if (!kind) return c.json({ error: 'Unknown daily ritual.' }, 400)
    if (!(await profileRow(db, sub)))
      return c.json({ error: 'Finish setting up your path first.' }, 409)
    await award(db, sub, kind)
    return c.json({ profile: await loadProfile(db, sub), today: await dayLog(db, sub) })
  })

  app.get('/api/phrases', async (c) => {
    const rows = await c
      .get('db')
      .prepare(
        'SELECT id, text, translation, lang, source, created_at FROM phrases WHERE owner_sub = ? ORDER BY created_at DESC, id DESC LIMIT 200',
      )
      .bind(c.get('user').sub)
      .all<PhraseRow>()
    return c.json({ phrases: rows.results.map(mapPhrase) })
  })

  app.post('/api/phrases', async (c) => {
    const db = c.get('db')
    const sub = c.get('user').sub
    const body = await readBody(c)
    if (!body)
      return c.json({ error: 'Add the phrase and its translation.' }, 400)
    const profile = await profileRow(db, sub)
    if (!profile)
      return c.json({ error: 'Finish setting up your path first.' }, 409)
    const text = clean(body.text, 200)
    const translation = clean(body.translation, 300)
    if (!text || !translation)
      return c.json({ error: 'Add the phrase and its translation.' }, 400)
    const source = clean(body.source, 24) ?? 'manual'
    const lang: Lang = profile.learn_lang === 'es' ? 'es' : 'en'
    const phrase = {
      id: crypto.randomUUID(),
      text,
      translation,
      lang,
      source,
      createdAt: Date.now(),
    }
    await db
      .prepare(
        'INSERT INTO phrases (id, owner_sub, text, translation, lang, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        phrase.id,
        sub,
        text,
        translation,
        lang,
        source,
        phrase.createdAt,
      )
      .run()
    return c.json({ phrase }, 201)
  })

  app.delete('/api/phrases/:id', async (c) => {
    const removed = await c
      .get('db')
      .prepare('DELETE FROM phrases WHERE id = ? AND owner_sub = ? RETURNING id')
      .bind(c.req.param('id'), c.get('user').sub)
      .first()
    return removed
      ? c.json({ ok: true })
      : c.json({ error: 'That phrase is not here.' }, 404)
  })

  app.get('/api/progress', async (c) => {
    const db = c.get('db')
    const sub = c.get('user').sub
    const profile = await loadProfile(db, sub)
    if (!profile)
      return c.json({ error: 'Finish setting up your path first.' }, 409)
    const [days, phraseCount, calls, sessions, groups, exchanges] =
      await Promise.all([
        recentDays(db, sub, 35),
        countPhrases(db, sub),
        db
          .prepare(
            `SELECT COUNT(*) AS total FROM call_members cm
             JOIN calls c ON c.id = cm.call_id
             WHERE cm.sub = ? AND cm.joined_at IS NOT NULL AND EXISTS (
               SELECT 1 FROM call_members other
               WHERE other.call_id = c.id AND other.joined_at IS NOT NULL
                 AND other.sub != c.starter_sub
             )`,
          )
          .bind(sub)
          .first<{ total: number }>(),
        db
          .prepare('SELECT COUNT(*) AS total FROM sessions WHERE owner_sub = ?')
          .bind(sub)
          .first<{ total: number }>(),
        db
          .prepare('SELECT COUNT(*) AS total FROM room_members WHERE sub = ?')
          .bind(sub)
          .first<{ total: number }>(),
        db
          .prepare(
            "SELECT COUNT(*) AS total FROM messages WHERE owner_sub = ? AND role = 'user'",
          )
          .bind(sub)
          .first<{ total: number }>(),
      ])
    return c.json({
      profile,
      days,
      phraseCount,
      callCount: calls?.total ?? 0,
      sessionCount: sessions?.total ?? 0,
      groupCount: groups?.total ?? 0,
      exchanges: exchanges?.total ?? 0,
    })
  })

  app.route('/', callRoutes)
  app.route('/', practiceRoutes)
  app.route('/', groupRoutes)

  app.notFound((c) =>
    c.req.path === '/api' || c.req.path.startsWith('/api/')
      ? c.json({ error: 'Endpoint not found.' }, 404)
      : c.env.ASSETS.fetch(c.req.raw),
  )
  app.onError((_error, c) =>
    c.json({ error: 'Something went wrong. Please try again.' }, 500),
  )
  return app
}
