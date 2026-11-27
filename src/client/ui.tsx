import {
  useEffect,
  useId,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { initials } from './format'
import { Icon, type IconName } from './icons'

type Variant = 'primary' | 'soft' | 'ghost' | 'quiet' | 'danger'

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  block?: boolean
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size}${block ? ' btn-block' : ''} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Card({
  children,
  className = '',
  tone = 'plain',
  id,
}: {
  children: ReactNode
  className?: string
  tone?: 'plain' | 'clay' | 'sage'
  id?: string
}) {
  return (
    <section id={id} className={`card card-${tone} ${className}`.trim()}>
      {children}
    </section>
  )
}

export function Pill({
  children,
  tone = 'soft',
  className = '',
}: {
  children: ReactNode
  tone?: 'soft' | 'clay' | 'sage' | 'gold'
  className?: string
}) {
  return <span className={`pill pill-${tone} ${className}`.trim()}>{children}</span>
}

export function PageHead({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  sub?: ReactNode
  action?: ReactNode
}) {
  return (
    <header className="page-head">
      {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
      <div className="page-head-row">
        <div className="page-head-copy">
          <h1 className="page-title">{title}</h1>
          {sub ? <p className="page-sub">{sub}</p> : null}
        </div>
        {action ? <div className="page-head-action">{action}</div> : null}
      </div>
    </header>
  )
}

export function Ring({
  value,
  size = 66,
  label,
  caption,
}: {
  value: number
  size?: number
  label?: ReactNode
  caption?: ReactNode
}) {
  const stroke = 6
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const progress = Math.max(0, Math.min(1, value))
  return (
    <div className="ring-wrap">
      <div className="ring" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--line)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--clay)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            className="ring-value"
          />
        </svg>
        <span className="ring-label">{label}</span>
      </div>
      {caption ? <span className="ring-caption">{caption}</span> : null}
    </div>
  )
}

const AVATAR_TONES = 5

export function Avatar({
  name,
  size = 'md',
  className = '',
}: {
  name: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}) {
  let hash = 0
  for (let index = 0; index < name.length; index += 1)
    hash = (hash * 31 + name.charCodeAt(index)) % 997
  return (
    <span
      className={`avatar avatar-${size} av-${hash % AVATAR_TONES} ${className}`.trim()}
      title={name}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { id: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`seg${option.id === value ? ' is-on' : ''}`}
          aria-pressed={option.id === value}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="sheet-wrap">
      <div className="sheet-scrim" onClick={onClose} />
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="sheet-head">
          <h2 id={titleId}>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer ? <footer className="sheet-foot">{footer}</footer> : null}
      </section>
    </div>,
    document.body,
  )
}

export function Empty({
  icon = 'leaf',
  title,
  body,
  action,
}: {
  icon?: IconName
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="empty">
      <span className="empty-mark" aria-hidden="true">
        <Icon name={icon} size={24} />
      </span>
      <h3>{title}</h3>
      <p>{body}</p>
      {action ? <div className="empty-action">{action}</div> : null}
    </div>
  )
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <span
          key={index}
          className="skeleton-line"
          style={{ width: `${92 - index * 12}%` }}
        />
      ))}
    </div>
  )
}

export function Spinner({ label = 'Working' }: { label?: string }) {
  return (
    <span className="spinner" role="status" aria-label={label}>
      <span />
      <span />
      <span />
    </span>
  )
}
