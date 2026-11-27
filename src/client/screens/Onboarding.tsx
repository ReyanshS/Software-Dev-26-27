import { useState } from 'react'
import { LANGS, LEVELS } from '../../shared/content'
import type { Lang, Level, Profile, Session } from '../../shared/types'
import { api } from '../api'
import { Icon, Mark } from '../icons'
import { Link } from '../router'
import { Button } from '../ui'

const GOALS = [5, 10, 15, 20]

export function Onboarding({
  onDone,
  mode,
  defaultName = '',
}: {
  onDone: (profile: Profile) => void
  mode: Session['mode']
  defaultName?: string
}) {
  const [step, setStep] = useState(0)
  const [known, setKnown] = useState<Lang>('en')
  const [learning, setLearning] = useState<Lang>('es')
  const [level, setLevel] = useState<Level>('beginner')
  const [goal, setGoal] = useState(10)
  const [name, setName] = useState(defaultName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function chooseKnown(value: Lang) {
    setKnown(value)
    setLearning(value === 'en' ? 'es' : 'en')
  }

  async function finish() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await api<{ profile: Profile }>('/api/profile', {
        method: 'POST',
        json: {
          displayName: name.trim() || 'Friend',
          known,
          learning,
          level,
          goal,
        },
      })
      onDone(result.profile)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Couldn’t save that.')
      setBusy(false)
    }
  }

  const canContinue = step !== 4

  return (
    <div className="onboard">
      <aside className="onboard-aside">
        <div className="onboard-aside-top">
          <span className="brand-mark">
            <Mark size={34} />
          </span>
          <span className="brand-word">grasp</span>
        </div>
        <div className="onboard-aside-copy">
          <h2>
            A place to use
            <br />
            what you're learning.
          </h2>
          <p>
            Short conversations with other people who are learning too. Pick
            English or Spanish to start.
          </p>
        </div>
        <div className="onboard-pair" aria-hidden="true">
          <span className="pair-chip">English</span>
          <span className="pair-arrow">⇄</span>
          <span className="pair-chip pair-chip-clay">Español</span>
        </div>
      </aside>

      <main className="onboard-main">
        <div className="onboard-panel">
          <div className="onboard-mobile-brand">
            <span className="brand-mark">
              <Mark size={28} />
            </span>
            <span className="brand-word">grasp</span>
          </div>

          {step > 0 ? (
            <div className="onboard-progress">
              <div className="onboard-dots" aria-hidden="true">
                {[1, 2, 3, 4].map((index) => (
                  <span
                    key={index}
                    className={`dot${index === step ? ' is-on' : ''}${index < step ? ' is-done' : ''}`}
                  />
                ))}
              </div>
              <span>Step {step} of 4</span>
            </div>
          ) : null}

          <div className="onboard-step" key={step}>
            {step === 0 ? (
              <>
                <p className="eyebrow">Start here</p>
                <h1>Practise with people who are learning too.</h1>
                <p className="onboard-lead">
                  Each day you get a word and a conversation, plus a scene you
                  can act out and speak with other people. You can also practise
                  alone.
                </p>
                <ul className="onboard-points">
                  <li>
                    <span className="point-mark">
                      <Icon name="users" size={16} />
                    </span>
                    <span>
                      <strong>Act out a scene together</strong>
                      <small>Start a room, send the code, and take turns speaking your lines.</small>
                    </span>
                  </li>
                  <li>
                    <span className="point-mark">
                      <Icon name="sparkle" size={16} />
                    </span>
                    <span>
                      <strong>A daily word and conversation</strong>
                      <small>Something short to take into a room or a scene.</small>
                    </span>
                  </li>
                </ul>
                <div className="onboard-actions">
                  <Button size="lg" onClick={() => setStep(1)}>
                    Choose your languages
                    <Icon name="arrowRight" size={18} />
                  </Button>
                </div>
                {mode === 'freebuff' ? (
                  <p className="onboard-fine">
                    Already using Grasp?{' '}
                    <Link href="/auth/freebuff/signin?returnTo=%2F">Sign in</Link>
                  </p>
                ) : null}
              </>
            ) : null}

            {step === 1 ? (
              <>
                <p className="eyebrow">Your languages</p>
                <h1>What do you already speak?</h1>
                <p className="onboard-lead">
                  Hints and translations will be in this language.
                </p>
                <div className="choices">
                  {(['en', 'es'] as Lang[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      className={`choice${known === lang ? ' is-on' : ''}`}
                      onClick={() => chooseKnown(lang)}
                      aria-pressed={known === lang}
                    >
                      <span className="choice-badge">{lang.toUpperCase()}</span>
                      <span className="choice-body">
                        <strong>{LANGS[lang].native}</strong>
                        <span>{LANGS[lang].name}</span>
                      </span>
                      <span className="choice-check">
                        <Icon name="check" size={16} />
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <p className="eyebrow">Learning</p>
                <h1>What do you want to learn?</h1>
                <p className="onboard-lead">
                  Grasp only supports English and Spanish for now.
                </p>
                <div className="choices">
                  {(['en', 'es'] as Lang[]).map((lang) => {
                    const off = lang === known
                    return (
                      <button
                        key={lang}
                        type="button"
                        className={`choice${learning === lang ? ' is-on' : ''}${off ? ' is-off' : ''}`}
                        onClick={() => !off && setLearning(lang)}
                        aria-pressed={learning === lang}
                        aria-disabled={off}
                        disabled={off}
                      >
                        <span className="choice-badge">{lang.toUpperCase()}</span>
                        <span className="choice-body">
                          <strong>{LANGS[lang].native}</strong>
                          <span>{off ? 'You already speak this' : `Learn ${LANGS[lang].name}`}</span>
                        </span>
                        <span className="choice-check">
                          <Icon name={off ? 'lock' : 'check'} size={16} />
                        </span>
                      </button>
                    )
                  })}
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <p className="eyebrow">Your level</p>
                <h1>How much {LANGS[learning].name} do you know?</h1>
                <p className="onboard-lead">
                  This sets the pace of the scenes. You can change it later.
                </p>
                <div className="level-choices">
                  {LEVELS.map((option, index) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`level-choice${level === option.id ? ' is-on' : ''}`}
                      onClick={() => setLevel(option.id)}
                      aria-pressed={level === option.id}
                    >
                      <span className="level-dots" aria-hidden="true">
                        {[0, 1, 2].map((dot) => (
                          <span key={dot} className={dot <= index ? 'is-filled' : ''} />
                        ))}
                      </span>
                      <span className="level-body">
                        <strong>{option.label}</strong>
                        <small>{option.note}</small>
                      </span>
                      <span className="choice-check">
                        <Icon name="check" size={16} />
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {step === 4 ? (
              <>
                <p className="eyebrow">Daily goal</p>
                <h1>How much time do you have?</h1>
                <p className="onboard-lead">
                  The daily word and one conversation take most people about ten
                  minutes. Pick a goal you can do on a normal day.
                </p>
                <div className="goal-row" role="group" aria-label="Daily goal">
                  {GOALS.map((value) => (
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
                <label className="field">
                  <span>Your name</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    maxLength={40}
                    placeholder="Alex"
                    autoComplete="given-name"
                  />
                </label>
                <p className="onboard-fine">
                  You can change this later on the Progress page.
                </p>
              </>
            ) : null}
          </div>

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          {step > 0 ? (
            <div className="onboard-nav">
              <Button
                variant="quiet"
                onClick={() => setStep((current) => Math.max(0, current - 1))}
                disabled={busy}
              >
                <Icon name="arrowLeft" size={17} />
                Back
              </Button>
              {canContinue ? (
                <Button onClick={() => setStep((current) => current + 1)} size="lg">
                  Continue
                  <Icon name="arrowRight" size={18} />
                </Button>
              ) : (
                <Button onClick={() => void finish()} size="lg" disabled={busy}>
                  {busy ? 'Saving…' : 'Start practising'}
                </Button>
              )}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}
