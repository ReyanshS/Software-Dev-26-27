import { useState, type FormEvent } from 'react'
import { LEVELS, SCENARIOS } from '../../shared/content'
import type { GroupSummary, Level } from '../../shared/types'
import { api } from '../api'
import { timeAgo } from '../format'
import { useLoader } from '../hooks'
import { Button, Card, Empty, PageHead, Pill, Skeleton } from '../ui'
import { Icon } from '../icons'
import { Link, navigate } from '../router'
import { useApp } from '../state'

function sceneTitle(id: string, learning: 'en' | 'es'): string {
  return (
    SCENARIOS.find((scenario) => scenario.id === id)?.[learning].title ?? id
  )
}

export function GroupsPage() {
  const { profile, toast } = useApp()
  const { data, loading, error, reload } = useLoader<{ groups: GroupSummary[] }>(
    '/api/groups',
  )
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [hostName, setHostName] = useState('')
  const [hostScenario, setHostScenario] = useState(SCENARIOS[0].id)
  const [hostLevel, setHostLevel] = useState<Level>(profile.level)
  const [hosting, setHosting] = useState(false)
  const [hostError, setHostError] = useState('')

  async function join(event: FormEvent) {
    event.preventDefault()
    if (joining || code.length !== 6) return
    setJoining(true)
    setJoinError('')
    try {
      const result = await api<{ group: GroupSummary }>('/api/groups/join', {
        method: 'POST',
        json: { code },
      })
      toast(`Joined “${result.group.name}”.`, 'good')
      navigate(`/groups/${result.group.id}`)
    } catch (caught) {
      setJoinError(
        caught instanceof Error ? caught.message : 'That code didn’t open a room.',
      )
      setJoining(false)
    }
  }

  async function host(event: FormEvent) {
    event.preventDefault()
    if (hosting) return
    if (!hostName.trim()) {
      setHostError('Give the room a name first.')
      return
    }
    setHosting(true)
    setHostError('')
    try {
      const result = await api<{ group: GroupSummary }>('/api/groups', {
        method: 'POST',
        json: {
          name: hostName.trim(),
          scenario: hostScenario,
          level: hostLevel,
        },
      })
      toast(`Room created. Code: ${result.group.code}.`, 'good')
      navigate(`/groups/${result.group.id}`)
    } catch (caught) {
      setHostError(
        caught instanceof Error ? caught.message : 'Couldn’t create that room.',
      )
      setHosting(false)
    }
  }

  const groups = data?.groups ?? []

  return (
    <div className="page">
      <PageHead
        eyebrow="Rooms"
        title="Rooms for small groups."
        sub="Join a room with a code, or start one and share the code. Each room has a scene and a prompt."
      />

      <div className="club-grid">
        <Card className="join-card" tone="clay">
          <div className="card-top">
            <Pill tone="clay">Have a code</Pill>
            <span className="card-index">01</span>
          </div>
          <h2>Join a room.</h2>
          <p className="muted">
            Enter the six-character code someone shared with you.
          </p>
          <form onSubmit={join} className="join-form">
            <label className="sr-only" htmlFor="room-code">
              Room code
            </label>
            <input
              id="room-code"
              className="code-input"
              value={code}
              onChange={(event) =>
                setCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 6),
                )
              }
              placeholder="ABC123"
              maxLength={6}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              inputMode="text"
            />
            <Button type="submit" disabled={code.length !== 6 || joining}>
              {joining ? 'Joining…' : 'Join room'}
            </Button>
          </form>
          {joinError ? (
            <p className="form-error" role="alert">
              {joinError}
            </p>
          ) : null}
        </Card>

        <Card className="host-card">
          <div className="card-top">
            <Pill tone="sage">Host</Pill>
            <span className="card-index">02</span>
          </div>
          <h2>Start a room.</h2>
          <p className="muted">
            Pick a scene. Everyone in the room gets the same prompt.
          </p>
          <form onSubmit={host} className="host-form">
            <label className="field">
              <span>Room name</span>
              <input
                value={hostName}
                onChange={(event) => setHostName(event.target.value)}
                maxLength={40}
                placeholder="Thursday cafés"
              />
            </label>
            <label className="field">
              <span>Scene</span>
              <select
                value={hostScenario}
                onChange={(event) => setHostScenario(event.target.value)}
              >
                {SCENARIOS.map((scenario) => (
                  <option key={scenario.id} value={scenario.id}>
                    {scenario[profile.learning].title}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              <span>Pace</span>
              <div className="segmented segmented-tight" role="group" aria-label="Room pace">
                {LEVELS.map((level) => (
                  <button
                    key={level.id}
                    type="button"
                    className={`seg${hostLevel === level.id ? ' is-on' : ''}`}
                    aria-pressed={hostLevel === level.id}
                    onClick={() => setHostLevel(level.id)}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </div>
            {hostError ? (
              <p className="form-error" role="alert">
                {hostError}
              </p>
            ) : null}
            <Button type="submit" disabled={hosting} block>
              {hosting ? 'Creating…' : 'Create room'}
              <Icon name="arrowRight" size={16} />
            </Button>
          </form>
        </Card>
      </div>

      <section className="section-block">
        <div className="section-head">
          <h2>Your rooms</h2>
          <span className="muted small">
            {groups.length} {groups.length === 1 ? 'room' : 'rooms'}
          </span>
        </div>
        {loading && !data ? (
          <Card>
            <Skeleton lines={3} />
          </Card>
        ) : error && !data ? (
          <Card>
            <p className="muted">{error}</p>
            <Button onClick={() => void reload()}>Try again</Button>
          </Card>
        ) : groups.length ? (
          <ul className="group-list">
            {groups.map((group) => (
              <li key={group.id}>
                <Link href={`/groups/${group.id}`} className="group-row">
                  <span className="group-mark">
                    <Icon name="users" size={19} />
                  </span>
                  <span className="group-body">
                    <span className="group-name-line">
                      <strong>{group.name}</strong>
                      {group.isHost ? <span className="host-tag">host</span> : null}
                    </span>
                    <span>
                      {sceneTitle(group.scenario, profile.learning)} ·{' '}
                      {group.members} {group.members === 1 ? 'person' : 'people'} ·{' '}
                      {timeAgo(group.lastAt)}
                    </span>
                  </span>
                  <span className="group-side">
                    {group.streak > 0 ? (
                      <Pill tone="gold">
                        <Icon name="flame" size={12} />
                        {group.streak}
                      </Pill>
                    ) : null}
                    <span className="group-code">{group.code}</span>
                  </span>
                  <Icon name="arrowRight" size={17} className="row-arrow" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            icon="users"
            title="You’re not in any rooms yet."
            body="Join with a code, or start a room and send the code to a friend."
          />
        )}
      </section>

    </div>
  )
}
