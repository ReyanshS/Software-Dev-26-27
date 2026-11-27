import { useState } from 'react'
import {
  LANGS,
  PROMPTS,
  SCENARIOS,
  THEMES,
  WORDS,
  dailyIndex,
  greeting,
  otherLang,
} from '../../shared/content'
import type { Dashboard as DashboardData, Phrase } from '../../shared/types'
import { api } from '../api'
import { dayNumber, firstName, longDate, timeAgo, weekdayLetter } from '../format'
import { useLoader } from '../hooks'
import { Icon } from '../icons'
import { Link } from '../router'
import { useApp } from '../state'
import {
  Button,
  Card,
  Empty,
  PageHead,
  Pill,
  Ring,
  Skeleton,
} from '../ui'

function scenarioTitle(id: string, learning: 'en' | 'es'): string {
  return (
    SCENARIOS.find((scenario) => scenario.id === id)?.[learning].title ?? id
  )
}

export function Dashboard() {
  const {
    profile,
    setProfile,
    refreshProfile,
    toast,
    speak,
    speaking,
  } = useApp()
  const { data, loading, error, reload } = useLoader<DashboardData>('/api/dashboard')
  const [keeping, setKeeping] = useState(false)
  const [showPromptTranslation, setShowPromptTranslation] = useState(false)

  const today = data?.today.day ?? new Date().toISOString().slice(0, 10)
  const flags = data?.today.flags ?? 0
  const did = {
    word: Boolean(flags & 1),
    practice: Boolean(flags & 4),
    group: Boolean(flags & 8),
  }
  const rituals = [did.word, did.practice, did.group].filter(Boolean).length

  const word = WORDS[dailyIndex(today, WORDS.length)]
  const side = word[profile.learning]
  const other = word[otherLang(profile.learning)]
  const theme = THEMES[word.theme][profile.known]
  const promptIndex = dailyIndex(today, PROMPTS.length)
  const prompt = PROMPTS[promptIndex]

  async function keepWord() {
    if (keeping || did.word) return
    setKeeping(true)
    try {
      await api('/api/phrases', {
        method: 'POST',
        json: {
          text: side.term,
          translation: other.term,
          source: 'daily',
        },
      })
      await api('/api/daily/complete', {
        method: 'POST',
        json: { kind: 'word' },
      })
      await Promise.all([reload(), refreshProfile()])
      toast(`Added “${side.term}” to your phrasebook. +8 XP`, 'good')
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t save that word.',
        'bad',
      )
    } finally {
      setKeeping(false)
    }
  }

  if (loading && !data)
    return (
      <div className="page">
        <PageHead
          eyebrow="Today"
          title={`${greeting(profile.learning, new Date().getHours())}…`}
          sub="Loading today’s word and conversation."
        />
        <div className="dash-grid">
          <div className="dash-main">
            <Card>
              <Skeleton lines={5} />
            </Card>
            <Card>
              <Skeleton lines={4} />
            </Card>
          </div>
          <aside className="dash-side">
            <Card>
              <Skeleton lines={4} />
            </Card>
            <Card>
              <Skeleton lines={3} />
            </Card>
          </aside>
        </div>
      </div>
    )

  if (error && !data)
    return (
      <div className="page">
        <PageHead title="Couldn’t load today." sub={error} />
        <Button onClick={() => void reload()}>Try again</Button>
      </div>
    )

  const week = data?.week ?? []
  const sessions = data?.sessions ?? []
  const groups = data?.groups ?? []
  const phrases: Phrase[] = data?.phrases ?? []

  return (
    <div className="page">
      <PageHead
        eyebrow={longDate(today)}
        title={`${greeting(profile.learning, new Date().getHours())}, ${firstName(profile.displayName)}.`}
        sub={
          profile.streak > 0
            ? `You’ve practised ${profile.streak} ${profile.streak === 1 ? 'day' : 'days'} in a row.`
            : `First day with ${LANGS[profile.learning].name}. Start with the word below.`
        }
        action={
          <Link className="btn btn-primary" href="/groups">
            Join a room
            <Icon name="users" size={17} />
          </Link>
        }
      />

      <div className="daily">
        <Card className="word-card" id="word">
            <div className="card-top">
              <Pill tone="clay">{theme}</Pill>
              <span className="card-index">Word {dailyIndex(today, WORDS.length) + 1}</span>
            </div>
            <h2 className="word-term">{side.term}</h2>
            <p className="word-phonetic">
              {side.phonetic} <span>·</span> {side.pos}
            </p>
            <p className="word-meaning">{other.term}</p>
            <blockquote className="word-example">
              “{side.example}”
              <span>{side.gloss}</span>
            </blockquote>
            <div className="word-actions">
              <Button
                variant="soft"
                onClick={() => speak(side.term, profile.learning)}
              >
                <Icon name="volume" size={17} />
                {speaking === side.term ? 'Speaking…' : 'Hear it'}
              </Button>
              <Button
                onClick={() => void keepWord()}
                disabled={did.word || keeping}
                className={did.word ? 'is-done' : ''}
              >
                <Icon name={did.word ? 'check' : 'bookmark'} size={17} />
                {did.word ? 'Saved today' : keeping ? 'Saving…' : 'Save word'}
              </Button>
            </div>
          </Card>

          <Card className="prompt-card" tone="clay">
            <div className="card-top">
              <span className="prompt-index">
                No. {String(promptIndex + 1).padStart(2, '0')}
              </span>
              <span className="prompt-theme">{prompt.theme}</span>
            </div>
            <p className="eyebrow">Today’s conversation</p>
            <h2 className="prompt-text">{prompt[profile.learning]}</h2>
            <p className="prompt-coach">{prompt.coach[profile.learning]}</p>
            <div className="prompt-help">
              <button
                type="button"
                className="prompt-help-btn"
                onClick={() => speak(prompt[profile.learning], profile.learning)}
              >
                <Icon name="volume" size={13} />
                {speaking === prompt[profile.learning] ? 'Speaking…' : 'Hear it'}
              </button>
              <button
                type="button"
                className="prompt-help-btn"
                onClick={() => setShowPromptTranslation((value) => !value)}
                aria-expanded={showPromptTranslation}
              >
                <Icon name="globe" size={13} />
                {showPromptTranslation
                  ? 'Hide translation'
                  : `Show ${LANGS[profile.known].name}`}
              </button>
            </div>
            {showPromptTranslation ? (
              <p className="prompt-translation">{prompt[profile.known]}</p>
            ) : null}
            <p className="prompt-cta-copy">
              Take it into a room, or speak it through with the solo partner.
            </p>
            <div className="prompt-actions">
              <Link className="btn btn-primary" href="/groups">
                <Icon name="users" size={16} />
                Take it into a room
              </Link>
              <Link className="btn btn-soft" href="/practice">
                <Icon name="mic" size={16} />
                Open a scene
              </Link>
            </div>
          </Card>
      </div>

      <div className="dash-grid">
        <div className="dash-main">
          <Card className="rooms-card">
            <div className="section-head section-head-tight">
              <h2>Your rooms</h2>
              <Link href="/groups" className="text-link">
                {groups.length ? 'See all' : 'Open one'}
              </Link>
            </div>
            {groups.length ? (
              <ul className="mini-rooms">
                {groups.slice(0, 2).map((group) => (
                  <li key={group.id}>
                    <Link href={`/groups/${group.id}`} className="mini-room">
                      <span className="mini-room-mark">
                        <Icon name="users" size={16} />
                      </span>
                      <span className="mini-room-body">
                        <strong>{group.name}</strong>
                        <span>
                          {group.members} {group.members === 1 ? 'person' : 'people'} ·{' '}
                          {group.code}
                        </span>
                      </span>
                      {group.streak > 0 ? (
                        <Pill tone="gold">
                          <Icon name="flame" size={12} /> {group.streak}
                        </Pill>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">
                Rooms are live audio calls with a scene to talk through. Join one
                with a code, or start your own.
              </p>
            )}
            <div className="rooms-actions">
              <Link className="btn btn-soft btn-sm" href="/groups">
                Join with a code
              </Link>
              <Link className="btn btn-ghost btn-sm" href="/groups">
                Start a room
              </Link>
            </div>
          </Card>

          <section className="section-block">
            <div className="section-head">
              <h2>Recent scenes</h2>
              <Link href="/practice" className="text-link">
                All scenes
              </Link>
            </div>
            {sessions.length ? (
              <ul className="session-list">
                {sessions.map((item) => (
                  <li key={item.id}>
                    <Link href={`/practice/${item.id}`} className="session-row">
                      <span className="session-glyph">
                        <Icon name="chat" size={18} />
                      </span>
                      <span className="session-body">
                        <strong>{scenarioTitle(item.scenario, profile.learning)}</strong>
                        <span>
                          {item.exchanges} {item.exchanges === 1 ? 'turn' : 'turns'} ·{' '}
                          {timeAgo(item.lastAt)}
                        </span>
                      </span>
                      <Icon name="arrowRight" size={17} className="row-arrow" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty
                icon="chat"
                title="You haven’t started a scene yet."
                body="The café scene takes about three minutes."
                action={
                  <Link className="btn btn-soft" href="/practice">
                    Choose a scene
                  </Link>
                }
              />
            )}
          </section>
        </div>

        <aside className="dash-side">
          <Card className="rhythm-card">
            <div className="rhythm-top">
              <div>
                <p className="eyebrow">Today</p>
                <h2>
                  {rituals} of 3<span className="rhythm-dot">.</span>
                </h2>
                <p className="muted">Your goal is {profile.goal} minutes.</p>
              </div>
              <Ring
                value={rituals / 3}
                label={`${rituals}/3`}
                size={68}
              />
            </div>
            <ul className="ritual-list">
              <li className={did.word ? 'is-done' : ''}>
                <span className="ritual-tick">
                  <Icon name={did.word ? 'check' : 'target'} size={14} />
                </span>
                <span>Word of the day</span>
                <em>+8</em>
              </li>
              <li className={did.practice ? 'is-done' : ''}>
                <span className="ritual-tick">
                  <Icon name={did.practice ? 'check' : 'target'} size={14} />
                </span>
                <span>A scene</span>
                <em>+22</em>
              </li>
              <li className={did.group ? 'is-done' : ''}>
                <span className="ritual-tick">
                  <Icon name={did.group ? 'check' : 'target'} size={14} />
                </span>
                <span>A room call</span>
                <em>+12</em>
              </li>
            </ul>
            <div className="week-strip" aria-label="Your last seven days">
              {week.map((day) => {
                const active = day.flags > 0
                return (
                  <div
                    className={`week-day${active ? ' is-on' : ''}${day.day === today ? ' is-today' : ''}`}
                    key={day.day}
                    title={`${longDate(day.day)} · ${active ? 'practised' : 'no practice'}`}
                  >
                    <span>{weekdayLetter(day.day)}</span>
                    <strong>{dayNumber(day.day)}</strong>
                    <i />
                  </div>
                )
              })}
            </div>
          </Card>

          <Card className="phrases-mini">
            <div className="section-head section-head-tight">
              <h2>Pocket phrases</h2>
              <Link href="/phrases" className="text-link">
                All
              </Link>
            </div>
            {phrases.length ? (
              <ul className="phrase-mini-list">
                {phrases.slice(0, 3).map((phrase) => (
                  <li key={phrase.id}>
                    <span>{phrase.text}</span>
                    <small>{phrase.translation}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">
                Words you save will show up here.
              </p>
            )}
          </Card>
        </aside>
      </div>
    </div>
  )
}
