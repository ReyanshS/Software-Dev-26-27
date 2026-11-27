import type { ReactNode } from 'react'
import { LANGS } from '../shared/content'
import { Avatar } from './ui'
import { Icon, Mark, type IconName } from './icons'
import { Link, usePath } from './router'
import { useApp } from './state'

const NAV: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: '/', label: 'Today', short: 'Today', icon: 'home' },
  { href: '/groups', label: 'Rooms', short: 'Rooms', icon: 'users' },
  { href: '/practice', label: 'Scenes', short: 'Scenes', icon: 'chat' },
  { href: '/phrases', label: 'Phrasebook', short: 'Phrases', icon: 'bookmark' },
  { href: '/progress', label: 'Progress', short: 'You', icon: 'chart' },
]

function active(path: string, href: string): boolean {
  if (href === '/') return path === '/'
  return path === href || path.startsWith(`${href}/`)
}

export function Shell({ children }: { children: ReactNode }) {
  const { profile, session } = useApp()
  const path = usePath()

  const streak = (
    <Link href="/progress" className="streak-pill" ariaLabel="See your streak">
      <span className="streak-flame">
        <Icon name="flame" size={17} />
      </span>
      <span>{profile.streak}</span>
      <span className="streak-pill-label">
        day{profile.streak === 1 ? '' : 's'}
      </span>
    </Link>
  )

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link href="/" className="brand" ariaLabel="Grasp home">
          <span className="brand-mark">
            <Mark size={30} />
          </span>
          <span className="brand-word">grasp</span>
        </Link>
        <p className="brand-note">Learning {LANGS[profile.learning].name}.</p>
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-item${active(path, item.href) ? ' is-active' : ''}`}
            >
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <Link href="/progress" className="streak-card">
            <span className="streak-flame streak-flame-lg">
              <Icon name="flame" size={20} />
            </span>
            <span className="streak-text">
              <strong>{profile.streak}</strong>
              <small>day streak</small>
            </span>
            <Icon name="arrowRight" size={16} className="streak-arrow" />
          </Link>
          <div className="account">
            <Avatar name={profile.displayName} size="sm" />
            <span className="account-text">
              <strong>{profile.displayName}</strong>
              <span>
                {LANGS[profile.known].name} → {LANGS[profile.learning].name}
              </span>
            </span>
          </div>
          {session.mode === 'freebuff' ? (
            <form method="post" action="/auth/freebuff/signout" className="signout-form">
              <button className="signout">Sign out</button>
            </form>
          ) : (
            <span className="local-badge">Local preview</span>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="mobile-bar">
          <Link href="/" className="brand brand-mobile" ariaLabel="Grasp home">
            <span className="brand-mark">
              <Mark size={26} />
            </span>
            <span className="brand-word">grasp</span>
          </Link>
          {streak}
        </header>
        <main id="main" className="content">
          {children}
        </main>
        <nav className="tabbar" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`tab${active(path, item.href) ? ' is-active' : ''}`}
            >
              <span className="tab-icon">
                <Icon name={item.icon} size={21} />
              </span>
              <span>{item.short}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}
