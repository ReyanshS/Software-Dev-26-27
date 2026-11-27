import { useEffect, useRef, useState } from 'react'
import { LANGS, PROMPTS, SCENARIOS } from '../../shared/content'
import type { CallSummary, GroupDetail, GroupMember } from '../../shared/types'
import { api } from '../api'
import { useRoomCall } from '../call'
import { useLoader } from '../hooks'
import { Icon } from '../icons'
import { Link, navigate } from '../router'
import { useApp } from '../state'
import {
  Avatar,
  Button,
  Card,
  PageHead,
  Pill,
  Sheet,
  Skeleton,
} from '../ui'

function sceneTitle(id: string, learning: 'en' | 'es'): string {
  return (
    SCENARIOS.find((scenario) => scenario.id === id)?.[learning].title ?? id
  )
}

function callLabel(mode: CallSummary['mode']): string {
  if (mode === 'direct') return 'One to one'
  if (mode === 'room') return 'Whole room'
  return 'Group call'
}

function participantLabel(member: GroupMember): string {
  if (member.isHost) return 'Host'
  return 'In this room'
}

function RemoteAudio({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    element.srcObject = stream
    void element.play().catch(() => {})
    return () => {
      element.srcObject = null
    }
  }, [stream])
  return <audio ref={ref} autoPlay playsInline className="remote-audio" />
}

export function GroupRoomPage({ id }: { id: string }) {
  const { profile, toast, session, speak, speaking } = useApp()
  const { data, loading, error, reload } = useLoader<GroupDetail>(
    `/api/groups/${id}`,
  )
  const roomCall = useRoomCall({
    roomId: id,
    session,
    onError: (message) => toast(message, 'bad'),
  })
  const [copied, setCopied] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [showPromptTranslation, setShowPromptTranslation] = useState(false)
  const [callSheet, setCallSheet] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const preview = import.meta.env.VITE_DEMO === 'true'

  // People can join after the room has opened. Keep the member list current
  // while nobody is already ringing, so a new person can be called too.
  useEffect(() => {
    if (roomCall.call || roomCall.incoming) return
    const timer = window.setInterval(() => void reload(), 5000)
    return () => window.clearInterval(timer)
  }, [reload, roomCall.call, roomCall.incoming])

  async function copyCode() {
    if (!data) return
    try {
      await navigator.clipboard.writeText(data.group.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
      toast('Code copied.', 'good')
    } catch {
      toast(`The code is ${data.group.code}.`, 'warm')
    }
  }

  async function leave() {
    if (leaving) return
    setLeaving(true)
    await roomCall.leave()
    try {
      await api(`/api/groups/${id}/leave`, { method: 'POST' })
      toast('You left the room.', 'warm')
      navigate('/groups')
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t leave the room.',
        'bad',
      )
      setLeaving(false)
    }
  }

  function openCallSheet(preselect: string[] = []) {
    setSelected(preselect)
    setCallSheet(true)
  }

  function togglePerson(sub: string) {
    setSelected((current) =>
      current.includes(sub)
        ? current.filter((item) => item !== sub)
        : [...current, sub],
    )
  }

  function startWith(subs: string[]) {
    if (!subs.length) return
    setCallSheet(false)
    void roomCall.start(subs)
  }

  function selectedLabel(members: GroupMember[]): string {
    if (selected.length === 1) {
      const member = members.find((item) => item.sub === selected[0])
      return member ? `Call ${member.name}` : 'Call one person'
    }
    if (selected.length === members.length) return 'Call the whole room'
    return `Start group call · ${selected.length}`
  }

  if (loading && !data)
    return (
      <div className="page">
        <PageHead eyebrow="Rooms" title="Opening the room…" />
        <Card>
          <Skeleton lines={6} />
        </Card>
      </div>
    )

  if (error && !data)
    return (
      <div className="page">
        <Link href="/groups" className="back-link">
          <Icon name="arrowLeft" size={16} />
          Rooms
        </Link>
        <PageHead title="Couldn’t open this room." sub={error} />
        <div className="row-actions">
          <Button onClick={() => void reload()}>Try again</Button>
          <Link className="btn btn-soft" href="/groups">
            Join with a code
          </Link>
        </div>
      </div>
    )

  if (!data) return null

  const promptIndex = Math.min(data.prompt, PROMPTS.length - 1)
  const prompt = PROMPTS[promptIndex]
  const scene = SCENARIOS.find((entry) => entry.id === data.group.scenario)
  const side = scene?.[profile.learning]
  const solo = data.members.length === 1
  const callable = data.members.filter((member) => !member.you)
  const activeCall = roomCall.call
  const incoming = roomCall.incoming

  return (
    <div className="page group-room">
      <Link href="/groups" className="back-link">
        <Icon name="arrowLeft" size={16} />
        Rooms
      </Link>

      <div className="room-title-row">
        <div>
          <p className="eyebrow">
            {sceneTitle(data.group.scenario, profile.learning)} · {data.members.length}{' '}
            {data.members.length === 1 ? 'person' : 'people'}
          </p>
          <h1 className="room-title">{data.group.name}</h1>
        </div>
        <div className="room-head-tools">
          <button type="button" className="code-pill" onClick={() => void copyCode()}>
            <span className="code-pill-label">Room code</span>
            <span className="code-pill-code">{data.group.code}</span>
            <span className="code-pill-action">
              <Icon name={copied ? 'check' : 'copy'} size={13} />
              {copied ? 'Copied' : 'Copy'}
            </span>
          </button>
          {!solo && !activeCall && !incoming ? (
            <Button
              variant="soft"
              size="sm"
              onClick={() => openCallSheet()}
              disabled={roomCall.starting}
            >
              <Icon name="phone" size={15} />
              Call
            </Button>
          ) : null}
          <Button variant="quiet" size="sm" onClick={() => setConfirmLeave(true)}>
            Leave
          </Button>
        </div>
      </div>

      <div className="group-meta-row">
        <div className="member-row">
          {data.members.map((member) => (
            <span
              key={member.sub}
              className={`member${member.you ? ' is-you' : ''}`}
            >
              <Avatar name={member.name} size="xs" />
              <span>
                {member.name}
                {member.you ? ' (you)' : ''}
              </span>
              {member.isHost ? <span className="member-host">host</span> : null}
            </span>
          ))}
        </div>
        <div className="group-stats">
          <Pill tone="gold">
            <Icon name="flame" size={12} />
            Room {data.group.streak}d
          </Pill>
          <Pill tone="sage">
            <Icon name="flame" size={12} />
            You {data.memberStreak}d
          </Pill>
        </div>
      </div>

      <Card className="group-scene" tone="clay">
        <div className="group-scene-copy">
          <p className="eyebrow">Conversation prompt</p>
          <h2>{prompt[profile.learning]}</h2>
          <p className="muted">{prompt.coach[profile.learning]}</p>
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
        </div>
        {side ? (
          <div className="scene-starters">
            <span className="scene-starters-label">Lines for this scene</span>
            {side.starters.slice(0, 2).map((starter) => (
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
        ) : null}
      </Card>

      {solo ? (
        <div className="solo-note">
          <Icon name="users" size={17} />
          <p>
            {preview
              ? 'This Vercel preview keeps rooms in this browser. Room codes and live audio arrive when the backend is connected.'
              : <>You’re the only one here so far. Share the code{' '}<strong>{data.group.code}</strong> and someone can join.</>}
          </p>
          {!preview ? (
            <Button variant="soft" size="sm" onClick={() => void copyCode()}>
              Copy code
            </Button>
          ) : null}
        </div>
      ) : null}

      {incoming ? (
        <Card className="incoming-call" tone="clay">
          <div className="incoming-call-head">
            <span className="incoming-ring">
              <Icon name="phone" size={22} />
            </span>
            <div>
              <p className="eyebrow">Incoming call</p>
              <h2>{incoming.starter.name} is calling.</h2>
              <p className="muted">
                {callLabel(incoming.mode)} ·{' '}
                {incoming.participants.length}{' '}
                {incoming.participants.length === 1 ? 'person' : 'people'}
              </p>
            </div>
          </div>
          <div className="incoming-call-actions">
            <Button onClick={() => void roomCall.accept()} disabled={roomCall.answering}>
              <Icon name="phone" size={16} />
              {roomCall.answering ? 'Joining…' : 'Join call'}
            </Button>
            <Button
              variant="quiet"
              onClick={() => void roomCall.decline()}
              disabled={roomCall.answering}
            >
              Not now
            </Button>
          </div>
        </Card>
      ) : activeCall ? (
        <Card className="call-card">
          <div className="call-head">
            <div>
              <p className="eyebrow">
                {callLabel(activeCall.mode)} ·{' '}
                {activeCall.status === 'ringing' ? 'Ringing' : 'Live audio'}
              </p>
              <h2>
                {activeCall.status === 'ringing'
                  ? 'Waiting for someone to join…'
                  : 'You’re on the call.'}
              </h2>
            </div>
            {!roomCall.mediaReady ? (
              <Button
                variant="soft"
                size="sm"
                onClick={() => void roomCall.enableMic()}
              >
                <Icon name="mic" size={15} />
                Join audio
              </Button>
            ) : (
              <Pill tone={roomCall.muted ? 'soft' : 'sage'}>
                <Icon name={roomCall.muted ? 'micOff' : 'mic'} size={12} />
                {roomCall.muted ? 'Muted' : 'Mic on'}
              </Pill>
            )}
          </div>

          <div className="call-people">
            {activeCall.participants.map((participant) => (
              <div
                key={participant.sub}
                className={`call-person${participant.status === 'joined' ? ' is-joined' : ''}`}
              >
                <Avatar name={participant.name} size="sm" />
                <span className="call-person-copy">
                  <strong>
                    {participant.you ? 'You' : participant.name}
                    {participant.isStarter ? ' · host' : ''}
                  </strong>
                  <small>
                    {participant.status === 'joined'
                      ? 'On call'
                      : participant.status === 'invited'
                        ? 'Ringing'
                        : participant.status === 'declined'
                          ? 'Declined'
                          : 'Left'}
                  </small>
                </span>
              </div>
            ))}
          </div>

          <div className="remote-audio-wrap">
            {Object.entries(roomCall.remoteStreams).map(([sub, stream]) => (
              <RemoteAudio key={sub} stream={stream} />
            ))}
          </div>

          <div className="call-controls">
            <Button
              variant={roomCall.muted ? 'soft' : 'ghost'}
              onClick={roomCall.toggleMute}
              disabled={!roomCall.mediaReady}
              aria-pressed={roomCall.muted}
            >
              <Icon name={roomCall.muted ? 'micOff' : 'mic'} size={16} />
              {roomCall.muted ? 'Unmute' : 'Mute'}
            </Button>
            {activeCall.isStarter ? (
              <Button variant="danger" onClick={() => void roomCall.end()}>
                <Icon name="phone" size={16} />
                End for everyone
              </Button>
            ) : (
              <Button variant="danger" onClick={() => void roomCall.leave()}>
                <Icon name="phone" size={16} />
                Leave call
              </Button>
            )}
          </div>
          <p className="practice-footnote">
            Audio goes directly between browsers. Nothing is recorded. Use
            headphones for group calls.
          </p>
        </Card>
      ) : (
        <Card className="talk-card">
          <div className="talk-head">
            <div>
              <p className="eyebrow">Live audio</p>
              <h2>Start a conversation.</h2>
              <p>
                Call one person, a few people, or the whole room. Everyone you
                choose gets a ring here.
              </p>
            </div>
            <span className="talk-orb" aria-hidden="true">
              <Icon name="phone" size={24} />
            </span>
          </div>

          {solo ? (
            <p className="muted">
              Invite someone with the room code before you start a call.
            </p>
          ) : (
            <>
              <div className="talk-people">
                {callable.map((member) => (
                  <button
                    key={member.sub}
                    type="button"
                    className="talk-person"
                    onClick={() => void roomCall.start([member.sub])}
                    disabled={roomCall.starting}
                  >
                    <Avatar name={member.name} size="sm" />
                    <span className="talk-person-copy">
                      <strong>{member.name}</strong>
                      <small>{participantLabel(member)}</small>
                    </span>
                    <span className="talk-person-call">
                      <Icon name="phone" size={14} />
                      Call
                    </span>
                  </button>
                ))}
              </div>
              <div className="talk-actions">
                <Button
                  onClick={() => openCallSheet()}
                  disabled={roomCall.starting}
                >
                  <Icon name="phone" size={16} />
                  Choose who to call
                </Button>
                <Button
                  variant="soft"
                  onClick={() => startWith(callable.map((member) => member.sub))}
                  disabled={roomCall.starting}
                >
                  <Icon name="users" size={16} />
                  Call the whole room
                </Button>
              </div>
            </>
          )}
        </Card>
      )}

      <Sheet
        open={callSheet}
        onClose={() => setCallSheet(false)}
        title="Who do you want to call?"
        footer={
          <div className="sheet-actions">
            <Button variant="quiet" onClick={() => setCallSheet(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => startWith(selected)}
              disabled={!selected.length || roomCall.starting}
            >
              <Icon name="phone" size={16} />
              {selectedLabel(callable)}
            </Button>
          </div>
        }
      >
        <p className="muted">
          Pick one person for a direct call, several for a group call, or all of
          them for a whole-room call.
        </p>
        <div className="call-picker">
          {callable.map((member) => {
            const checked = selected.includes(member.sub)
            return (
              <label
                key={member.sub}
                className={`call-choice${checked ? ' is-on' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => togglePerson(member.sub)}
                />
                <Avatar name={member.name} size="sm" />
                <span className="call-choice-copy">
                  <strong>{member.name}</strong>
                  <small>{participantLabel(member)}</small>
                </span>
                <span className="call-choice-check" aria-hidden="true">
                  <Icon name="check" size={14} />
                </span>
              </label>
            )
          })}
        </div>
      </Sheet>

      <Sheet
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        title="Leave this room?"
        footer={
          <div className="sheet-actions">
            <Button variant="quiet" onClick={() => setConfirmLeave(false)}>
              Stay
            </Button>
            <Button variant="danger" onClick={() => void leave()} disabled={leaving}>
              {leaving ? 'Leaving…' : 'Leave room'}
            </Button>
          </div>
        }
      >
        <p className="muted">
          This also leaves any live call. You can rejoin with the room code.
        </p>
      </Sheet>
    </div>
  )
}
