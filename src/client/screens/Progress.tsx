import { useState } from 'react'
import { LANGS, LEVELS, POCKET_NOTES } from '../../shared/content'
import type { Level, Profile, Progress } from '../../shared/types'
import { api } from '../api'
import { useLoader } from '../hooks'
import { Icon, type IconName } from '../icons'
import { navigate } from '../router'
import { useApp } from '../state'
import {
  Button,
  Card,
  PageHead,
  Pill,
  Segmented,
  Sheet,
  Skeleton,
} from '../ui'

function heatLevel(flags: number): number {
  let count = 0
  if (flags & 1) count += 1
  if (flags & 4) count += 1
  if (flags & 8) count += 1
  return count
}

function Stat({
  icon,
  value,
  label,
  note,
}: {
  icon: IconName
  value: string | number
  label: string
  note: string
}) {
  return (
    <div className="stat">
      <span className="stat-mark">
        <Icon name={icon} size={18} />
      </span>
      <strong>{value}</strong>
      <span className="stat-label">{label}</span>
      <span className="stat-note">{note}</span>
    </div>
  )
}

export function ProgressPage() {
  const { profile, setProfile, toast, session } = useApp()
  const { data, loading, error, reload } = useLoader<Progress>('/api/progress')
  const [name, setName] = useState(profile.displayName)
  const [level, setLevel] = useState<Level>(profile.level)
  const [goal, setGoal] = useState(profile.goal)
  const [saving, setSaving] = useState(false)
  const [swapping, setSwapping] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)

  const days = data?.days ?? []
  const notes = POCKET_NOTES[profile.learning]

  async function savePath() {
    if (saving) return
    setSaving(true)
    try {
      const result = await api<{ profile: Profile }>('/api/profile', {
        method: 'PATCH',
        json: { displayName: name.trim() || 'Friend', level, goal },
      })
      setProfile(result.profile)
      toast('Saved.', 'good')
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t save that.',
        'bad',
      )
    } finally {
      setSaving(false)
    }
  }

  async function resetProgress() {
    if (resetting) return
    setResetting(true)
    try {
      await api('/api/profile', { method: 'DELETE' })
      setResetOpen(false)
      navigate('/')
      setProfile(null)
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t reset your progress.',
        'bad',
      )
      setResetting(false)
    }
  }

  async function reverse() {
    if (swapping) return
    setSwapping(true)
    try {
      const result = await api<{ profile: Profile }>('/api/profile', {
        method: 'PATCH',
        json: {
          known: profile.learning,
          learning: profile.known,
        },
      })
      setProfile(result.profile)
      toast(
        `Now practising ${LANGS[profile.known].name}. Rooms and saved phrases stay; scenes start fresh in the new language.`,
        'warm',
      )
      await reload()
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t change languages.',
        'bad',
      )
    } finally {
      setSwapping(false)
    }
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Progress"
        title="Your progress."
        sub="What you’ve done since you started."
        action={
          <Pill tone="gold">
            <Icon name="flame" size={14} />
            {profile.streak} day{profile.streak === 1 ? '' : 's'} streak
          </Pill>
        }
      />

      {loading && !data ? (
        <Card>
          <Skeleton lines={6} />
        </Card>
      ) : error && !data ? (
        <Card>
          <p className="muted">{error}</p>
          <Button onClick={() => void reload()}>Try again</Button>
        </Card>
      ) : (
        <>
          <div className="stat-grid">
            <Stat
              icon="flame"
              value={profile.streak}
              label="day streak"
              note="One activity a day counts"
            />
            <Stat
              icon="sparkle"
              value={profile.xp}
              label="XP earned"
              note="From everything you finish"
            />
            <Stat
              icon="bookmark"
              value={data?.phraseCount ?? 0}
              label="phrases saved"
              note="In your phrasebook"
            />
            <Stat
              icon="mic"
              value={data?.exchanges ?? 0}
              label="turns taken"
              note="Across all your scenes"
            />
          </div>

          <Card className="heat-card">
            <div className="section-head">
              <div>
                <h2>The last five weeks</h2>
                <p className="muted small">
                  {days.filter((day) => heatLevel(day.flags) > 0).length}{' '}
                  {days.filter((day) => heatLevel(day.flags) > 0).length === 1
                    ? 'day'
                    : 'days'}{' '}
                  with activity.
                </p>
              </div>
              <div className="heat-key" aria-hidden="true">
                <span className="heat-cell heat-0" />
                <span className="heat-cell heat-1" />
                <span className="heat-cell heat-2" />
                <span className="heat-cell heat-3" />
              </div>
            </div>
            <div className="heatmap" role="img" aria-label="Daily activity over five weeks">
              {days.map((day) => {
                const levelValue = heatLevel(day.flags)
                return (
                  <span
                    key={day.day}
                    className={`heat-cell heat-${levelValue}`}
                    title={`${day.day} · ${levelValue ? `${levelValue} activities` : 'nothing'}`}
                  />
                )
              })}
            </div>
            <div className="heat-foot">
              <span>
                <Icon name="chat" size={14} />
                {data?.sessionCount ?? 0} scenes
              </span>
              <span>
                <Icon name="users" size={14} />
                {data?.groupCount ?? 0} rooms
              </span>
              <span>
                <Icon name="phone" size={14} />
                {data?.callCount ?? 0} room calls
              </span>
            </div>
          </Card>

          <div className="progress-grid">
            <Card className="pocket-card">
              <div className="section-head">
                <h2>Pocket grammar</h2>
                <Pill tone="sage">{LANGS[profile.learning].name}</Pill>
              </div>
              <p className="muted small">
                Common mistakes and how to fix them.
              </p>
              <div className="pocket-list">
                {notes.map((note) => (
                  <details key={note.title} className="pocket">
                    <summary>
                      <span>{note.title}</span>
                      <Icon name="chevronDown" size={16} />
                    </summary>
                    <p>{note.body}</p>
                    <code>{note.example}</code>
                  </details>
                ))}
              </div>
            </Card>

            <div className="progress-side">
              <Card className="path-card">
                <div className="section-head">
                  <h2>Your path</h2>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => void reverse()}
                    disabled={swapping}
                  >
                    {swapping ? 'Swapping…' : 'Reverse it'}
                  </button>
                </div>
                <div className="path-pair">
                  <span>
                    <small>You speak</small>
                    <strong>{LANGS[profile.known].native}</strong>
                  </span>
                  <Icon name="arrowRight" size={18} />
                  <span>
                    <small>You are learning</small>
                    <strong>{LANGS[profile.learning].native}</strong>
                  </span>
                </div>
                <label className="field">
                  <span>What people call you</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={40}
                  />
                </label>
                <div className="field">
                  <span>Pace</span>
                  <Segmented
                    value={level}
                    options={LEVELS.map((option) => ({
                      id: option.id,
                      label: option.label,
                    }))}
                    onChange={setLevel}
                    label="Practice pace"
                  />
                </div>
                <div className="field">
                  <span>Daily goal</span>
                  <div className="goal-row goal-row-sm" role="group" aria-label="Daily goal">
                    {[5, 10, 15, 20].map((value) => (
                      <button
                        key={value}
                        type="button"
                        className={`goal-chip${goal === value ? ' is-on' : ''}`}
                        onClick={() => setGoal(value)}
                        aria-pressed={goal === value}
                      >
                        <strong>{value}</strong>
                        <span>min</span>
                      </button>
                    ))}
                  </div>
                </div>
                <Button onClick={() => void savePath()} disabled={saving} block>
                  {saving ? 'Saving…' : 'Save changes'}
                </Button>
              </Card>

              <Card className="ai-note-card" tone="sage">
                <div className="ai-note-head">
                  <span className="stat-mark">
                    <Icon name="leaf" size={18} />
                  </span>
                  <h2>AI is the backup</h2>
                </div>
                <p>
                  Grasp runs on live rooms, spoken scenes and local grammar
                  checks. A model is only used when you switch on the AI backup
                  inside a solo scene
                  {session.ai ? '' : ' (no key is connected yet)'}.
                </p>
                <p className="muted small">
                  There’s a limit of 30 model calls per person per day. If the
                  backup is unavailable, the guided partner keeps the scene going.
                </p>
              </Card>
            </div>
          </div>

          <Card className="reset-card">
            <div className="section-head">
              <div>
                <h2>Start over</h2>
                <p className="muted small">
                  Delete your profile and everything saved to it.
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setResetOpen(true)}
              >
                Reset progress
              </Button>
            </div>
          </Card>

          <Sheet
            open={resetOpen}
            onClose={() => {
              if (!resetting) setResetOpen(false)
            }}
            title="Reset your progress?"
            footer={
              <div className="sheet-actions">
                <Button
                  variant="quiet"
                  onClick={() => setResetOpen(false)}
                  disabled={resetting}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  onClick={() => void resetProgress()}
                  disabled={resetting}
                >
                  {resetting ? 'Resetting…' : 'Reset everything'}
                </Button>
              </div>
            }
          >
            <p className="muted">
              This deletes your profile, saved phrases, scenes and room
              memberships. You’ll go back to the start and set up again. It
              can’t be undone.
            </p>
          </Sheet>
        </>
      )}
    </div>
  )
}
