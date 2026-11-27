import { afterAll, beforeAll, expect, test } from 'bun:test'
import { Miniflare } from 'miniflare'
import { SCENARIOS } from '../src/shared/content'
import { createApp } from '../src/worker/app'
import { currentUser, type Env } from '../src/worker/auth'

const runtime = new Miniflare({
  workers: [
    {
      config: {
        name: 'test-db',
        compatibilityDate: '2026-11-11',
        manifest: {
          mainModule: 'index.js',
          modules: {
            'index.js': {
              type: 'esm',
              contents:
                'export default { fetch() { return new Response("test") } }',
            },
          },
        },
        env: { DB: { type: 'd1', name: 'grasp-test' } },
      },
    },
  ],
  port: 0,
})
let env: Env
beforeAll(async () => {
  const db = await runtime.getD1Database('DB')
  env = {
    DB: db as unknown as D1Database,
    APP_ORIGIN: 'https://app.example.test',
    ASSETS: {
      fetch: async () => new Response('public page'),
    } as unknown as Fetcher,
  }
}, 20_000)
afterAll(() => runtime.dispose())

// This identity seam exists only in the app factory. The Worker entrypoint
// never reads these test headers and always calls the real auth SDK.
const app = createApp(async (request) => {
  const sub = request.headers.get('test-user')
  return sub ? { sub } : null
})
const call = (
  path: string,
  user?: string,
  method = 'GET',
  body?: unknown,
  origin = env.APP_ORIGIN!,
) =>
  app.request(
    `https://app.example.test${path}`,
    {
      method,
      headers: {
        ...(user ? { 'test-user': user } : {}),
        Origin: origin,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    env,
  )

async function onboard(user: string, extra: Record<string, unknown> = {}) {
  const response = await call('/api/profile', user, 'POST', {
    displayName: user,
    known: 'en',
    learning: 'es',
    level: 'beginner',
    goal: 10,
    ...extra,
  })
  expect(response.status).toBe(200)
  const body = (await response.json()) as {
    profile: { displayName: string; known: string; learning: string; xp: number }
  }
  return body.profile
}

test('private routes refuse signed-out and foreign-origin requests', async () => {
  for (const [path, method] of [
    ['/api/profile', 'GET'],
    ['/api/dashboard', 'GET'],
    ['/api/phrases', 'GET'],
    ['/api/practice', 'GET'],
    ['/api/groups', 'GET'],
    ['/api/progress', 'GET'],
  ]) {
    const response = await call(path, undefined, method)
    expect(response.status).toBe(401)
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  }
  expect((await call('/api/session')).status).toBe(200)
  expect(
    (
      await call(
        '/api/profile',
        'alice',
        'POST',
        { known: 'en', learning: 'es' },
        'https://evil.test',
      )
    ).status,
  ).toBe(403)
  expect(await (await call('/')).text()).toBe('public page')
  expect((await call('/api/health')).status).toBe(200)
})

test('onboarding validates the pair and isolates profiles', async () => {
  expect(
    (
      await call('/api/profile', 'alice', 'POST', {
        known: 'en',
        learning: 'en',
      })
    ).status,
  ).toBe(400)
  const alice = await onboard('alice', { learning: 'es', known: 'en' })
  expect(alice).toMatchObject({ known: 'en', learning: 'es', xp: 0 })
  const bob = (await (await call('/api/profile', 'bob')).json()) as {
    profile: unknown
  }
  expect(bob.profile).toBeNull()
  const patched = await call('/api/profile', 'alice', 'PATCH', { goal: 15 })
  expect(await patched.json()).toMatchObject({ profile: { goal: 15 } })
})

test('the daily word awards its XP only once', async () => {
  await onboard('dana')
  const first = (await (
    await call('/api/daily/complete', 'dana', 'POST', { kind: 'word' })
  ).json()) as { profile: { xp: number }; today: { flags: number } }
  expect(first.profile.xp).toBe(8)
  expect(first.today.flags).toBe(1)
  const again = (await (
    await call('/api/daily/complete', 'dana', 'POST', { kind: 'word' })
  ).json()) as { profile: { xp: number } }
  expect(again.profile.xp).toBe(8)
  const dashboard = (await (
    await call('/api/dashboard', 'dana')
  ).json()) as {
    profile: { xp: number; streak: number }
    today: { flags: number }
    week: unknown[]
  }
  expect(dashboard.profile.xp).toBe(8)
  expect(dashboard.profile.streak).toBe(1)
  expect(dashboard.today.flags).toBe(1)
  expect(dashboard.week).toHaveLength(7)
  expect(
    (await call('/api/daily/complete', 'dana', 'POST', { kind: 'prompt' }))
      .status,
  ).toBe(400)
  expect(
    (await call('/api/daily/complete', 'dana', 'POST', { kind: 'group' }))
      .status,
  ).toBe(400)
})

test('spoken scenes keep the coach flow and writing endpoints are gone', async () => {
  await onboard('erin')
  const opened = await call('/api/practice', 'erin', 'POST', { scenario: 'cafe' })
  expect(opened.status).toBe(201)
  const { session } = (await opened.json()) as {
    session: { id: string }
  }
  const detail = (await (
    await call(`/api/practice/${session.id}`, 'erin')
  ).json()) as { messages: { role: string; gloss: string | null }[] }
  expect(detail.messages).toHaveLength(1)
  expect(detail.messages[0].role).toBe('coach')
  expect(detail.messages[0].gloss).toBeTruthy()

  const sent = await call(`/api/practice/${session.id}/messages`, 'erin', 'POST', {
    content: 'yo quiero un cafe, por favor',
  })
  expect(sent.status).toBe(200)
  const body = (await sent.json()) as {
    messages: { role: string; note: string | null; source: string }[]
    achieved: string[]
    profile: { xp: number }
  }
  expect(body.messages[0].role).toBe('user')
  expect(body.messages[0].note).toContain('yo')
  expect(body.messages[1].role).toBe('coach')
  expect(body.messages[1].source).toBe('coach')
  expect(body.achieved).toContain('Order a drink')
  expect(body.profile.xp).toBe(22)

  expect(
    (
      await call('/api/entries', 'erin', 'POST', {
        prompt: 0,
        body: 'un café, por favor',
      })
    ).status,
  ).toBe(404)
  expect(
    (
      await call('/api/tutor/review', 'erin', 'POST', {
        text: 'yo quiero un cafe?',
      })
    ).status,
  ).toBe(404)
  expect(
    (await call('/api/translate', 'erin', 'POST', { text: 'hola' })).status,
  ).toBe(404)
})

test('the English direction uses English scene content and replies', async () => {
  await onboard('nora', { known: 'es', learning: 'en' })
  const opened = await call('/api/practice', 'nora', 'POST', { scenario: 'cafe' })
  expect(opened.status).toBe(201)
  const { session } = (await opened.json()) as { session: { id: string } }
  const detail = (await (
    await call(`/api/practice/${session.id}`, 'nora')
  ).json()) as { messages: { role: string; content: string }[] }
  const cafe = SCENARIOS.find((scenario) => scenario.id === 'cafe')!
  expect(detail.messages[0].role).toBe('coach')
  expect(detail.messages[0].content).toBe(cafe.en.opener.text)

  const sent = await call(`/api/practice/${session.id}/messages`, 'nora', 'POST', {
    content: 'I would like a coffee, please',
  })
  expect(sent.status).toBe(200)
  const body = (await sent.json()) as {
    messages: { role: string; content: string }[]
    profile: { xp: number }
  }
  expect(body.messages[0].role).toBe('user')
  expect(body.messages[1].role).toBe('coach')
  expect(cafe.en.coach.map((line) => line.text)).toContain(
    body.messages[1].content,
  )
  expect(body.profile.xp).toBe(22)
})

test('phrases remember their own language when the path reverses', async () => {
  await onboard('maya')
  const first = await call('/api/phrases', 'maya', 'POST', {
    text: 'la cuenta',
    translation: 'the bill',
    source: 'scene',
  })
  expect(first.status).toBe(201)
  expect((await first.json()) as { phrase: { lang: string } }).toMatchObject({
    phrase: { lang: 'es' },
  })

  const opened = await call('/api/practice', 'maya', 'POST', { scenario: 'cafe' })
  expect(opened.status).toBe(201)

  const swapped = await call('/api/profile', 'maya', 'PATCH', {
    known: 'es',
    learning: 'en',
  })
  expect(swapped.status).toBe(200)
  expect(await swapped.json()).toMatchObject({
    profile: { known: 'es', learning: 'en' },
  })

  // Old scenes were in Spanish and must not be replayed with an English voice.
  expect(await (await call('/api/practice', 'maya')).json()).toEqual({
    sessions: [],
  })
  const progress = (await (await call('/api/progress', 'maya')).json()) as {
    sessionCount: number
    exchanges: number
  }
  expect(progress.sessionCount).toBe(0)
  expect(progress.exchanges).toBe(0)

  const second = await call('/api/phrases', 'maya', 'POST', {
    text: 'the bill',
    translation: 'la cuenta',
    source: 'scene',
  })
  expect(second.status).toBe(201)
  expect(await second.json()).toMatchObject({ phrase: { lang: 'en' } })
  const listed = (await (await call('/api/phrases', 'maya')).json()) as {
    phrases: { text: string; lang: string }[]
  }
  expect(listed.phrases).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ text: 'la cuenta', lang: 'es' }),
      expect.objectContaining({ text: 'the bill', lang: 'en' }),
    ]),
  )
})

test('rooms call one person, several people, or the whole room', async () => {
  await onboard('frank')
  await onboard('gina')
  await onboard('hank')
  await onboard('ivy')
  const created = await call('/api/groups', 'frank', 'POST', {
    name: 'Thursday cafés',
    scenario: 'cafe',
    level: 'curious',
  })
  expect(created.status).toBe(201)
  const { group } = (await created.json()) as {
    group: { id: string; code: string; members: number; isHost: boolean }
  }
  expect(group.code).toMatch(/^[A-Z0-9]{6}$/)
  expect(group.members).toBe(1)
  expect(group.isHost).toBe(true)

  for (const user of ['gina', 'hank', 'ivy']) {
    const joined = await call('/api/groups/join', user, 'POST', {
      code: group.code,
    })
    expect(joined.status).toBe(200)
  }
  expect((await call(`/api/groups/${group.id}`, 'stranger')).status).toBe(403)
  const room = (await (await call(`/api/groups/${group.id}`, 'frank')).json()) as {
    members: unknown[]
    group: { streak: number }
    messages?: unknown
  }
  expect(room.members).toHaveLength(4)
  expect(room.group.streak).toBe(0)
  expect(room.messages).toBeUndefined()

  // A direct call rings one person.
  const direct = await call(`/api/groups/${group.id}/calls`, 'frank', 'POST', {
    subs: ['gina'],
  })
  expect(direct.status).toBe(201)
  const directCall = (await direct.json()) as {
    call: { id: string; mode: string; status: string; participants: unknown[] }
  }
  expect(directCall.call).toMatchObject({ mode: 'direct', status: 'ringing' })
  expect(directCall.call.participants).toHaveLength(2)

  const ginaIncoming = (await (
    await call(`/api/groups/${group.id}/call`, 'gina')
  ).json()) as { call: { id: string; youJoined: boolean } | null }
  expect(ginaIncoming.call).toMatchObject({
    id: directCall.call.id,
    youJoined: false,
  })
  expect(await (await call(`/api/groups/${group.id}/call`, 'ivy')).json()).toEqual({
    call: null,
  })
  expect(
    (
      await call(`/api/groups/${group.id}/calls`, 'gina', 'POST', {
        subs: ['frank'],
      })
    ).status,
  ).toBe(409)

  const declined = await call(
    `/api/calls/${directCall.call.id}/answer`,
    'gina',
    'POST',
    { accept: false },
  )
  expect(declined.status).toBe(200)
  expect(await declined.json()).toMatchObject({ call: { status: 'ended' } })
  expect(
    await (await call(`/api/groups/${group.id}`, 'frank')).json(),
  ).toMatchObject({ group: { streak: 0 } })

  // A selected group call is not the whole room.
  const selected = await call(`/api/groups/${group.id}/calls`, 'frank', 'POST', {
    subs: ['gina', 'hank'],
  })
  expect(selected.status).toBe(201)
  const selectedCall = (await selected.json()) as {
    call: { id: string; mode: string }
  }
  expect(selectedCall.call.mode).toBe('group')
  expect(
    (
      await call(`/api/calls/${selectedCall.call.id}/end`, 'gina', 'POST')
    ).status,
  ).toBe(403)
  expect(
    (
      await call(`/api/calls/${selectedCall.call.id}/end`, 'frank', 'POST')
    ).status,
  ).toBe(200)

  // Everyone in the room can be invited together.
  const wholeRoom = await call(
    `/api/groups/${group.id}/calls`,
    'frank',
    'POST',
    { subs: ['gina', 'hank', 'ivy'] },
  )
  expect(wholeRoom.status).toBe(201)
  const roomCall = (await wholeRoom.json()) as {
    call: { id: string; mode: string; status: string }
  }
  expect(roomCall.call).toMatchObject({ mode: 'room', status: 'ringing' })

  const accepted = await call(
    `/api/calls/${roomCall.call.id}/answer`,
    'gina',
    'POST',
    { accept: true },
  )
  expect(accepted.status).toBe(200)
  expect(await accepted.json()).toMatchObject({
    call: { status: 'active', youJoined: true },
  })

  const signal = await call(
    `/api/calls/${roomCall.call.id}/signals`,
    'frank',
    'POST',
    { to: 'gina', kind: 'offer', payload: 'test-offer' },
  )
  expect(signal.status).toBe(201)
  const inbox = (await (
    await call(`/api/calls/${roomCall.call.id}/signals?after=0`, 'gina')
  ).json()) as { signals: { from: string; kind: string; payload: string }[] }
  expect(inbox.signals).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        from: 'frank',
        kind: 'offer',
        payload: 'test-offer',
      }),
    ]),
  )
  expect(
    (
      await call(`/api/calls/${roomCall.call.id}/signals`, 'hank', 'POST', {
        to: 'frank',
        kind: 'offer',
        payload: 'not-joined',
      })
    ).status,
  ).toBe(403)

  const left = await call(`/api/calls/${roomCall.call.id}/leave`, 'gina', 'POST')
  expect(left.status).toBe(200)
  expect(await left.json()).toMatchObject({ call: { status: 'active' } })
  expect(
    (await call(`/api/calls/${roomCall.call.id}/end`, 'frank', 'POST')).status,
  ).toBe(200)

  const ginaProgress = (await (
    await call('/api/progress', 'gina')
  ).json()) as { callCount: number }
  const frankProgress = (await (
    await call('/api/progress', 'frank')
  ).json()) as { callCount: number }
  const hankProgress = (await (
    await call('/api/progress', 'hank')
  ).json()) as { callCount: number }
  expect(ginaProgress.callCount).toBe(1)
  expect(frankProgress.callCount).toBe(1)
  expect(hankProgress.callCount).toBe(0)
  expect(
    await (await call(`/api/groups/${group.id}`, 'frank')).json(),
  ).toMatchObject({ group: { streak: 1 } })

  expect(
    (
      await call(`/api/groups/${group.id}/messages`, 'frank', 'POST', {
        body: 'hola',
      })
    ).status,
  ).toBe(404)
  expect(
    (await call(`/api/groups/${group.id}/leave`, 'gina', 'POST')).status,
  ).toBe(200)
  expect((await call(`/api/groups/${group.id}`, 'gina')).status).toBe(403)
})

test('reset removes one profile and its data, leaving everyone else alone', async () => {
  await onboard('zoe')
  await onboard('yuki')
  await call('/api/phrases', 'zoe', 'POST', {
    text: 'la cuenta',
    translation: 'the bill',
    source: 'scene',
  })
  await call('/api/phrases', 'yuki', 'POST', {
    text: 'la mesa',
    translation: 'the table',
    source: 'scene',
  })
  const opened = await call('/api/practice', 'zoe', 'POST', { scenario: 'cafe' })
  const { session } = (await opened.json()) as { session: { id: string } }
  await call(`/api/practice/${session.id}/messages`, 'zoe', 'POST', {
    content: 'hola',
  })
  const created = await call('/api/groups', 'zoe', 'POST', {
    name: 'Reset room',
    scenario: 'cafe',
    level: 'beginner',
  })
  const { group } = (await created.json()) as {
    group: { id: string; code: string }
  }

  const reset = await call('/api/profile', 'zoe', 'DELETE')
  expect(reset.status).toBe(200)
  expect(await reset.json()).toEqual({ ok: true })
  expect(await (await call('/api/profile', 'zoe')).json()).toEqual({ profile: null })
  expect(await (await call('/api/phrases', 'zoe')).json()).toEqual({ phrases: [] })
  expect(await (await call('/api/practice', 'zoe')).json()).toEqual({ sessions: [] })
  expect(await (await call('/api/groups', 'zoe')).json()).toEqual({ groups: [] })
  expect((await call('/api/dashboard', 'zoe')).status).toBe(409)
  expect(
    (
      await call('/api/groups/join', 'yuki', 'POST', { code: group.code })
    ).status,
  ).toBe(404)

  const yuki = (await (await call('/api/phrases', 'yuki')).json()) as {
    phrases: unknown[]
  }
  expect(yuki.phrases).toHaveLength(1)
  expect((await call('/api/profile', 'yuki')).status).toBe(200)
})

test('local preview identity never activates on hosted origins', async () => {
  expect(
    await currentUser(new Request('https://app.example.test/'), {} as Env),
  ).toBeNull()
  expect(
    await currentUser(new Request('http://localhost:5000/'), {
      APP_ORIGIN: 'https://app.example.test',
    } as Env),
  ).toBeNull()
  expect(
    await currentUser(new Request('http://localhost:5000/'), {} as Env),
  ).toMatchObject({ sub: 'local-preview' })
})
