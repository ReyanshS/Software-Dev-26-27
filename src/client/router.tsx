import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'

const listeners = new Set<() => void>()
let listening = false

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  if (!listening) {
    window.addEventListener('popstate', emit)
    listening = true
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function currentPath() {
  return window.location.pathname
}

export function navigate(to: string) {
  if (to === currentPath()) return
  window.history.pushState(null, '', to)
  emit()
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, currentPath, () => '/')
}

type LinkProps = {
  href: string
  children: ReactNode
  className?: string
  ariaLabel?: string
  onNavigate?: () => void
}

export function Link({ href, children, className, ariaLabel, onNavigate }: LinkProps) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return
    event.preventDefault()
    onNavigate?.()
    navigate(href)
  }
  return (
    <a href={href} className={className} aria-label={ariaLabel} onClick={handleClick}>
      {children}
    </a>
  )
}
