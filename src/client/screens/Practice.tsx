import { useEffect, useRef, useState } from 'react'
import { LANGS, LEVELS, SCENARIOS } from '../../shared/content'
import type {
  ChatMessage,
  Level,
  PracticeDetail,
  PracticeSession,
  Profile,
} from '../../shared/types'
import { api } from '../api'
import { timeAgo } from '../format'
import { useLoader, useSpeechInput } from '../hooks'
import { Icon, Mark } from '../icons'
import { Link, navigate } from '../router'
import { useApp } from '../state'
import { Button, Card, PageHead, Pill, Sheet, Skeleton } from '../ui'

const levelTone: Record<Level, 'sage' | 'gold' | 'clay'> = {
  beginner: 'sage',
  curious: 'gold',
  confident: 'clay',
}

function levelLabel(level: Level): string {
  return LEVELS.find((item) => item.id === level)?.label ?? level
}

export function PracticePage() {
  const { profile, toast } = useApp()
  const { data, loading, error, reload } = useLoader<{
    sessions: PracticeSession[]
  }>('/api/practice')
  const [filter, setFilter] = useState<'all' | Level>('all')
  const [starting, setStarting] = useState<string | null>(null)

  async function start(scenarioId: string) {
    if (starting) return
    setStarting(scenarioId)
    try {
      const result = await api<{ session: PracticeSession }>('/api/practice', {
        method: 'POST',
        json: { scenario: scenarioId },
      })
      navigate(`/practice/${result.session.id}`)
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t open that scene.',
        'bad',
      )
      setStarting(null)
    }
  }

  const scenes = SCENARIOS.filter(
    (scenario) => filter === 'all' || scenario.level === filter,
  )
  const recent = data?.sessions ?? []

  return (
    <div className="page">
      <PageHead
        eyebrow="Roleplay"
        title="Practise a conversation."
        sub={`Short scenes in ${LANGS[profile.learning].name}, alone or in a room. Pick one to start.`}
      />

      <Link href="/groups" className="coach-banner group-banner">
        <span className="coach-pulse" aria-hidden="true" />
        <div>
          <strong>Scenes work better with someone.</strong>
          <span>
            Join a room, share the code, and speak it through together. The solo
            partner is here when you’re on your own.
          </span>
        </div>
        <Icon name="arrowRight" size={17} className="group-banner-arrow" />
      </Link>

      {recent.length ? (
        <section className="section-block">
          <div className="section-head">
            <h2>Recent scenes</h2>
          </div>
          <ul className="session-list">
            {recent.slice(0, 3).map((item) => {
              const scene = SCENARIOS.find((entry) => entry.id === item.scenario)
              return (
                <li key={item.id}>
                  <Link href={`/practice/${item.id}`} className="session-row">
                    <span className="session-glyph">
                      <Icon name="chat" size={18} />
                    </span>
                    <span className="session-body">
                      <strong>
                        {scene?.[profile.learning].title ?? item.scenario}
                      </strong>
                      <span>
                        {item.exchanges} {item.exchanges === 1 ? 'turn' : 'turns'} ·{' '}
                        {timeAgo(item.lastAt)}
                      </span>
                    </span>
                    <Icon name="arrowRight" size={17} className="row-arrow" />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      <div className="section-head">
        <h2>Choose a scene</h2>
        <div className="filter-row" role="group" aria-label="Filter scenes">
          <button
            type="button"
            className={`filter-chip${filter === 'all' ? ' is-on' : ''}`}
            onClick={() => setFilter('all')}
            aria-pressed={filter === 'all'}
          >
            All
          </button>
          {LEVELS.map((level) => (
            <button
              key={level.id}
              type="button"
              className={`filter-chip${filter === level.id ? ' is-on' : ''}`}
              onClick={() => setFilter(level.id)}
              aria-pressed={filter === level.id}
            >
              {level.label}
            </button>
          ))}
        </div>
      </div>

      {error && !data ? (
        <Card>
          <p className="muted">{error}</p>
          <Button onClick={() => void reload()}>Try again</Button>
        </Card>
      ) : loading && !data ? (
        <div className="scene-grid">
          {[0, 1, 2].map((index) => (
            <Card key={index}>
              <Skeleton lines={4} />
            </Card>
          ))}
        </div>
      ) : (
        <div className="scene-grid">
          {scenes.map((scenario, index) => {
            const side = scenario[profile.learning]
            return (
              <article className="scene-card" key={scenario.id}>
                <div className="scene-top">
                  <span className="scene-index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <Pill tone={levelTone[scenario.level]}>
                    {levelLabel(scenario.level)}
                  </Pill>
                </div>
                <h3>{side.title}</h3>
                <p className="scene-blurb">{side.blurb}</p>
                <div className="scene-meta">
                  <span>
                    <Icon name="clock" size={14} />
                    {scenario.minutes} min
                  </span>
                  <span>
                    <Icon name="target" size={14} />
                    {side.goals.length} missions
                  </span>
                </div>
                <Button
                  block
                  onClick={() => void start(scenario.id)}
                  disabled={Boolean(starting)}
                >
                  {starting === scenario.id ? 'Opening…' : 'Start scene'}
                  <Icon name="arrowRight" size={16} />
                </Button>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

function CoachMessage({ message }: { message: ChatMessage }) {
  const { speak, speaking, profile } = useApp()
  const [gloss, setGloss] = useState(false)
  return (
    <div className="msg msg-coach">
      <span className="msg-avatar" aria-hidden="true">
        <Mark size={24} />
      </span>
      <div className="msg-body">
        <div className="msg-bubble">
          <p>{message.content}</p>
          <div className="msg-tools">
            <button
              type="button"
              className="msg-tool"
              onClick={() => speak(message.content, profile.learning)}
              aria-label="Hear this line"
            >
              <Icon name="volume" size={14} />
              {speaking === message.content ? 'Speaking' : 'Hear'}
            </button>
            {message.gloss ? (
              <button
                type="button"
                className="msg-tool"
                onClick={() => setGloss((value) => !value)}
                aria-expanded={gloss}
              >
                <Icon name="globe" size={14} />
                {gloss ? 'Hide' : 'Translate'}
              </button>
            ) : null}
            {message.source === 'ai' ? <span className="msg-source">AI</span> : null}
          </div>
          {gloss && message.gloss ? (
            <p className="msg-gloss">{message.gloss}</p>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function UserMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="msg msg-user">
      <div className="msg-body">
        <div className="msg-bubble msg-bubble-user">
          <p>{message.content}</p>
        </div>
        {message.note ? (
          <p className="msg-note">
            <Icon name="sparkle" size={13} />
            {message.note}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function PracticeRoomPage({ id }: { id: string }) {
  const { profile, setProfile, toast, session, speak } = useApp()
  const { data, setData, loading, error, reload } = useLoader<PracticeDetail>(
    `/api/practice/${id}`,
  )
  const [transcript, setTranscript] = useState('')
  const [sending, setSending] = useState(false)
  const [aiBackup, setAiBackup] = useState(false)
  const [ended, setEnded] = useState(false)
  const [readAloud, setReadAloud] = useState(true)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const nearBottom = useRef(true)
  const warned = useRef(false)
  const canReadAloud =
    typeof window !== 'undefined' && 'speechSynthesis' in window
  const {
    supported: canSpeak,
    listening,
    toggle: toggleSpeech,
  } = useSpeechInput({
    lang: profile.learning,
    onText: setTranscript,
    onFinal: (value) => void sendMessage(value),
    onError: (message) => toast(message, 'bad'),
  })

  function handleVoice() {
    if (!listening) setTranscript('')
    toggleSpeech()
  }

  const messageCount = data?.messages.length ?? 0
  useEffect(() => {
    const node = scrollRef.current
    if (node && nearBottom.current) node.scrollTop = node.scrollHeight
  }, [messageCount, sending])

  const scenario = data
    ? SCENARIOS.find((entry) => entry.id === data.session.scenario) ?? SCENARIOS[0]
    : null
  const side = scenario ? scenario[profile.learning] : null
  const exchanges =
    data?.messages.filter((message) => message.role === 'user').length ?? 0
  const lastCoach = data
    ? [...data.messages].reverse().find((message) => message.role === 'coach')
    : undefined

  async function sendMessage(value: string) {
    const content = value.trim()
    if (!content || sending || !data) return
    setSending(true)
    nearBottom.current = true
    try {
      const result = await api<{
        messages: ChatMessage[]
        achieved: string[]
        source: 'ai' | 'coach'
        profile: Profile
      }>(`/api/practice/${data.session.id}/messages`, {
        method: 'POST',
        json: { content, useAi: aiBackup },
      })
      setData((current) =>
        current
          ? {
              ...current,
              messages: [...current.messages, ...result.messages],
              achieved: result.achieved,
            }
          : current,
      )
      setProfile(result.profile)
      setTranscript('')
      const reply = result.messages.find((message) => message.role === 'coach')
      if (canReadAloud && readAloud && reply) {
        speak(reply.content, profile.learning)
      }
      if (session.ai && aiBackup && result.source === 'coach' && !warned.current) {
        warned.current = true
        toast(
          'The AI backup wasn’t available, so the guided reply was used.',
          'warm',
        )
      }
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Your line didn’t send.',
        'bad',
      )
    } finally {
      setSending(false)
    }
  }

  async function saveLine() {
    if (!lastCoach) return
    try {
      await api('/api/phrases', {
        method: 'POST',
        json: {
          text: lastCoach.content,
          translation: lastCoach.gloss ?? lastCoach.content,
          source: 'scene',
        },
      })
      toast('Saved to your phrasebook.', 'good')
      setEnded(false)
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t save that line.',
        'bad',
      )
    }
  }

  if (loading && !data)
    return (
      <div className="page">
        <PageHead eyebrow="Practice" title="Opening the scene…" />
        <Card>
          <Skeleton lines={6} />
        </Card>
      </div>
    )

  if (error && !data)
    return (
      <div className="page">
        <Link href="/practice" className="back-link">
          <Icon name="arrowLeft" size={16} />
          All scenes
        </Link>
        <PageHead title="Couldn’t open this scene." sub={error} />
        <div className="row-actions">
          <Button onClick={() => void reload()}>Try again</Button>
          <Link className="btn btn-soft" href="/practice">
            Pick another
          </Link>
        </div>
      </div>
    )

  if (!data || !side)
    return (
      <div className="page">
        <PageHead title="Couldn’t open this scene." />
      </div>
    )

  return (
    <div className="page practice-room">
      <div className="room-head">
        <Link href="/practice" className="back-link">
          <Icon name="arrowLeft" size={16} />
          All scenes
        </Link>
        <div className="room-title-row">
          <div>
            <p className="eyebrow">
              {levelLabel(data.session.level)} · {scenario?.minutes ?? 3} min
            </p>
            <h1 className="room-title">{side.title}</h1>
          </div>
          <div className="room-head-tools">
            {canReadAloud ? (
              <Button
                variant={readAloud ? 'soft' : 'ghost'}
                size="sm"
                onClick={() => setReadAloud((value) => !value)}
                aria-pressed={readAloud}
                title="Read your partner’s replies out loud"
              >
                <Icon name="volume" size={14} />
                {readAloud ? 'Read aloud' : 'Read aloud off'}
              </Button>
            ) : null}
            {session.ai ? (
              <Button
                variant={aiBackup ? 'soft' : 'ghost'}
                size="sm"
                onClick={() => setAiBackup((value) => !value)}
                aria-pressed={aiBackup}
              >
                <Icon name="sparkle" size={14} />
                AI backup {aiBackup ? 'on' : 'off'}
              </Button>
            ) : null}
            <Button variant="ghost" onClick={() => setEnded(true)}>
              End scene
            </Button>
          </div>
        </div>
        <div className="missions" aria-label="Scene missions">
          {side.goals.map((goal) => {
            const done = data.achieved.includes(goal.label)
            return (
              <span key={goal.label} className={`mission${done ? ' is-done' : ''}`}>
                <Icon name={done ? 'check' : 'target'} size={14} />
                {goal.label}
              </span>
            )
          })}
        </div>
      </div>

      <Card className="chat-card">
        <div
          className="chat-scroll"
          ref={scrollRef}
          onScroll={(event) => {
            const node = event.currentTarget
            nearBottom.current =
              node.scrollHeight - node.scrollTop - node.clientHeight < 90
          }}
          role="log"
          aria-live="polite"
          aria-label="Conversation"
        >
          {data.messages.map((message) =>
            message.role === 'coach' ? (
              <CoachMessage key={message.id} message={message} />
            ) : (
              <UserMessage key={message.id} message={message} />
            ),
          )}
          {sending ? (
            <div className="msg msg-coach">
              <span className="msg-avatar" aria-hidden="true">
                <Mark size={24} />
              </span>
              <div className="msg-bubble typing" aria-label="Your partner is responding">
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : null}
        </div>

        <div className="chat-starters" aria-label="Starter lines to hear">
          {side.starters.slice(0, 3).map((starter) => (
            <button
              key={starter}
              type="button"
              className="starter"
              onClick={() => speak(starter, profile.learning)}
              title="Hear this starter"
            >
              <Icon name="volume" size={12} />
              {starter}
            </button>
          ))}
        </div>

        <div className="voice-dock">
          <button
            type="button"
            className={`talk-button${listening ? ' is-listening' : ''}`}
            onClick={handleVoice}
            disabled={!canSpeak || sending}
            aria-pressed={listening}
            aria-label={listening ? 'Stop and send your line' : 'Speak your reply'}
          >
            <span className="talk-icon">
              <Icon name="mic" size={22} />
            </span>
            <span className="talk-copy">
              <strong>
                {listening
                  ? 'Listening…'
                  : sending
                    ? 'Sending your line…'
                    : 'Speak your reply'}
              </strong>
              <small>
                {listening
                  ? 'Pause or tap again to send'
                  : 'Tap to speak, then pause to send'}
              </small>
            </span>
          </button>
          {transcript ? (
            <p className="voice-transcript" aria-live="polite">
              {transcript}
            </p>
          ) : null}
          {!canSpeak ? (
            <p className="voice-error">
              Voice input needs a browser with speech recognition, such as
              Chrome, Edge or Safari.
            </p>
          ) : null}
        </div>
      </Card>

      <p className="practice-footnote">
        Speak your line, pause or tap again to send it, and hear the reply.
        Speech is transcribed in your browser; no audio is recorded.
      </p>

      <Sheet
        open={ended}
        onClose={() => setEnded(false)}
        title="How it went"
        footer={
          <div className="sheet-actions">
            <Button variant="quiet" onClick={() => setEnded(false)}>
              Keep going
            </Button>
            <Button onClick={() => navigate('/practice')}>Back to scenes</Button>
          </div>
        }
      >
        <div className="summary-stats">
          <div>
            <strong>{exchanges}</strong>
            <span>{exchanges === 1 ? 'turn taken' : 'turns taken'}</span>
          </div>
          <div>
            <strong>
              {data.achieved.length}/{side.goals.length}
            </strong>
            <span>missions done</span>
          </div>
        </div>
        <ul className="summary-missions">
          {side.goals.map((goal) => {
            const done = data.achieved.includes(goal.label)
            return (
              <li key={goal.label} className={done ? 'is-done' : ''}>
                <Icon name={done ? 'check' : 'target'} size={15} />
                {goal.label}
              </li>
            )
          })}
        </ul>
        {lastCoach ? (
          <div className="summary-line">
            <p className="eyebrow">Last line</p>
            <blockquote>{lastCoach.content}</blockquote>
            <Button variant="soft" size="sm" onClick={() => void saveLine()}>
              <Icon name="bookmark" size={15} />
              Save to phrasebook
            </Button>
          </div>
        ) : null}
        <p className="muted small">
          Missions are optional. Stop whenever you like.
        </p>
      </Sheet>
    </div>
  )
}
