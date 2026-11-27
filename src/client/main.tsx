import { useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import type { Profile, Session } from '../shared/types'
import { api } from './api'
import { Mark } from './icons'
import { Link, usePath } from './router'
import { Shell } from './shell'
import { AppProvider } from './state'
import { Button } from './ui'
import { Dashboard } from './screens/Dashboard'
import { GroupsPage } from './screens/Groups'
import { GroupRoomPage } from './screens/Room'
import { Onboarding } from './screens/Onboarding'
import { PhrasesPage } from './screens/Phrases'
import { PracticePage, PracticeRoomPage } from './screens/Practice'
import { ProgressPage } from './screens/Progress'
import './style.css'
import './design.css'

function Splash() {
  return (
    <div className="splash">
      <span className="brand-mark">
        <Mark size={44} />
      </span>
      <span className="brand-word splash-word">grasp</span>
      <span className="spinner" aria-label="Loading Grasp">
        <span />
        <span />
        <span />
      </span>
    </div>
  )
}

function Gate({ mode }: { mode: Session['mode'] }) {
  const setup = mode === 'setup'
  return (
    <div className="gate">
      <div className="gate-inner">
        <div className="gate-brand">
          <span className="brand-mark">
            <Mark size={34} />
          </span>
          <span className="brand-word">grasp</span>
        </div>
        <h1>{setup ? 'Sign-in isn’t set up yet.' : 'Sign in to Grasp.'}</h1>
        <p className="gate-lead">
          {setup
            ? 'This deployment doesn’t have sign-in configured. Once it does, this page will let people in.'
            : 'Grasp is a small place to practise Spanish or English. Sign in to join a room or keep your progress.'}
        </p>
        {!setup ? (
          <>
            <div className="gate-actions">
              <a className="btn btn-primary btn-lg" href="/auth/freebuff/signin?returnTo=%2F">
                Sign in with Freebuff
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </>
        ) : null}
        <p className="gate-fine">
          <Link href="/">Back to Grasp</Link>
        </p>
      </div>
      <div className="gate-art" aria-hidden="true">
        <span className="gate-bubble gate-bubble-1">¿Qué tal?</span>
        <span className="gate-bubble gate-bubble-2">How&rsquo;s your day?</span>
        <span className="gate-bubble gate-bubble-3">Bien, ¿y tú?</span>
        <span className="gate-sprout">
          <Mark size={96} />
        </span>
      </div>
    </div>
  )
}

function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="gate">
      <div className="gate-inner">
        <h1>That didn&rsquo;t open.</h1>
        <p className="gate-lead">{message}</p>
        <div className="gate-actions">
          <Button onClick={() => window.location.reload()}>Try again</Button>
        </div>
      </div>
    </div>
  )
}

function NotFound() {
  return (
    <div className="not-found">
      <span className="eyebrow">404</span>
      <h1>Page not found.</h1>
      <p>The link may be old, or the address may have a typo.</p>
      <Link className="btn btn-primary" href="/">
        Back to today
      </Link>
    </div>
  )
}

function titleFor(path: string): string {
  if (path === '/') return 'Today · Grasp'
  if (path.startsWith('/practice/')) return 'Scene · Grasp'
  if (path === '/practice') return 'Scenes · Grasp'
  if (path.startsWith('/groups/')) return 'Room · Grasp'
  if (path === '/groups') return 'Rooms · Grasp'
  if (path === '/phrases') return 'Phrasebook · Grasp'
  if (path === '/progress') return 'Progress · Grasp'
  return 'Grasp'
}

function AppRoutes() {
  const path = usePath()
  useEffect(() => {
    document.title = titleFor(path)
  }, [path])

  const practice = /^\/practice\/([^/]+)$/.exec(path)
  const group = /^\/groups\/([^/]+)$/.exec(path)

  let page: ReactNode = <NotFound />
  if (path === '/') page = <Dashboard />
  else if (practice)
    page = (
      <PracticeRoomPage
        key={practice[1]}
        id={decodeURIComponent(practice[1])}
      />
    )
  else if (path === '/practice') page = <PracticePage />
  else if (group)
    page = (
      <GroupRoomPage key={group[1]} id={decodeURIComponent(group[1])} />
    )
  else if (path === '/groups') page = <GroupsPage />
  else if (path === '/phrases') page = <PhrasesPage />
  else if (path === '/progress') page = <ProgressPage />

  return <Shell>{page}</Shell>
}

function Root() {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const next = await api<Session>('/api/session')
        if (!live) return
        setSession(next)
        if (next.user && next.database) {
          const result = await api<{ profile: Profile | null }>('/api/profile')
          if (live) setProfile(result.profile)
        }
      } catch (caught) {
        if (live)
          setProblem(
            caught instanceof Error
              ? caught.message
              : 'Couldn’t reach Grasp.',
          )
      }
    })()
    return () => {
      live = false
    }
  }, [])

  if (problem) return <ErrorScreen message={problem} />
  if (!session) return <Splash />
  if (!session.user) return <Gate mode={session.mode} />
  if (!session.database) return <Gate mode="setup" />
  if (!profile)
    return (
      <Onboarding
        mode={session.mode}
        defaultName={
          session.mode === 'freebuff'
            ? session.user.name?.trim().split(/\s+/)[0] ?? ''
            : ''
        }
        onDone={(next) => setProfile(next)}
      />
    )

  return (
    <AppProvider
      session={session}
      profile={profile}
      setProfile={(next) => setProfile(next)}
    >
      <AppRoutes />
    </AppProvider>
  )
}

createRoot(document.getElementById('root')!).render(<Root />)
