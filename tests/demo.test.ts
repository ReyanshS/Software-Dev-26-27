import { beforeEach, expect, test } from 'vitest'
import { demoApi, resetPreview } from '../src/client/demo'
import type {
  GroupDetail,
  GroupSummary,
  PracticeSession,
  Profile,
  Progress,
  Session,
} from '../src/shared/types'

beforeEach(() => resetPreview())

const call = <T>(path: string, method = 'GET', json?: unknown) =>
  demoApi<T>(path, { method, json })

test('the Vercel preview can onboard, save a word and keep a scene', async () => {
  const session = await call<Session>('/api/session')
  expect(session).toMatchObject({
    user: { sub: 'vercel-preview' },
    mode: 'local',
    database: true,
  })

  await expect(
    call('/api/profile', 'POST', {
      displayName: 'Vercel Friend',
      known: 'en',
      learning: 'es',
      level: 'beginner',
      goal: 10,
    }),
  ).resolves.toMatchObject({
    profile: { displayName: 'Vercel Friend', known: 'en', learning: 'es' },
  })

  await call('/api/phrases', 'POST', {
    text: 'la vergüenza',
    translation: 'embarrassment',
    source: 'daily',
  })
  await call('/api/daily/complete', 'POST', { kind: 'word' })
  const dashboard = await call<{
    profile: Profile
    today: { flags: number }
    phrases: { text: string }[]
  }>('/api/dashboard')
  expect(dashboard.profile).toMatchObject({ xp: 8, streak: 1 })
  expect(dashboard.today.flags).toBe(1)
  expect(dashboard.phrases[0].text).toBe('la vergüenza')

  const opened = await call<{ session: PracticeSession }>('/api/practice', 'POST', {
    scenario: 'cafe',
  })
  const sent = await call<{ messages: { role: string }[]; profile: Profile }>(
    `/api/practice/${opened.session.id}/messages`,
    'POST',
    { content: 'yo quiero un cafe, por favor' },
  )
  expect(sent.messages.map((message) => message.role)).toEqual(['user', 'coach'])
  expect(sent.profile.xp).toBe(30)

  const progress = await call<Progress>('/api/progress')
  expect(progress).toMatchObject({ sessionCount: 1, exchanges: 1, phraseCount: 1 })
})

test('the preview can create, join and leave a local room', async () => {
  await call('/api/profile', 'POST', {
    displayName: 'Vercel Friend',
    known: 'en',
    learning: 'es',
  })
  const created = await call<{ group: GroupSummary }>('/api/groups', 'POST', {
    name: 'Preview room',
    scenario: 'cafe',
    level: 'beginner',
  })
  expect(created.group).toMatchObject({ members: 1, isHost: true })
  expect(created.group.code).toMatch(/^[A-Z0-9]{6}$/)

  const joined = await call<{ group: GroupSummary }>('/api/groups/join', 'POST', {
    code: created.group.code,
  })
  expect(joined.group.id).toBe(created.group.id)

  const detail = await call<GroupDetail>(`/api/groups/${created.group.id}`)
  expect(detail.members).toHaveLength(1)
  expect(detail.members[0]).toMatchObject({ you: true, isHost: true })
  await expect(
    call(`/api/groups/${created.group.id}/call`),
  ).resolves.toEqual({ call: null })

  await call(`/api/groups/${created.group.id}/leave`, 'POST')
  const groups = await call<{ groups: GroupSummary[] }>('/api/groups')
  expect(groups.groups).toHaveLength(0)
})

test('resetting the preview returns to onboarding', async () => {
  await call('/api/profile', 'POST', {
    displayName: 'Vercel Friend',
    known: 'en',
    learning: 'es',
  })
  await call('/api/profile', 'DELETE')
  expect(await call('/api/profile')).toEqual({ profile: null })
})