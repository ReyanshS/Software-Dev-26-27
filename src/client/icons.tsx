import type { ReactNode } from 'react'

const icons: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M4 10.6 12 4l8 6.6V20a1 1 0 0 1-1 1h-4.6v-6H9.6v6H5a1 1 0 0 1-1-1z" />
    </>
  ),
  chat: (
    <>
      <path d="M20.5 12a8.5 8.5 0 0 1-8.5 8.5H8.4L4 23v-4.2A8.5 8.5 0 1 1 20.5 12Z" />
      <path d="M8.5 10.5h7M9 14h6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3.5 20v-1.3A4.7 4.7 0 0 1 8.2 14h1.6a4.7 4.7 0 0 1 4.7 4.7V20" />
      <path d="M16.4 4.9a3.2 3.2 0 0 1 0 6.2M17.6 14.2a4.4 4.4 0 0 1 3 4.2V20" />
    </>
  ),
  bookmark: (
    <>
      <path d="M6.5 4h11a1 1 0 0 1 1 1v15.2a.6.6 0 0 1-.94.5L12 17l-5.56 3.7a.6.6 0 0 1-.94-.5V5a1 1 0 0 1 1-1Z" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20h16M7.5 20v-5.5M12 20V9M16.5 20v-8.5" />
    </>
  ),
  flame: (
    <>
      <path d="M12 3.2c3.6 4 6 6.6 6 10a6 6 0 0 1-12 0c0-2.1 1-3.6 2.6-5.2.4 1.5 1 2.3 2 2.8.2-2.4 1.4-4.6 1.4-7.6Z" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  arrowRight: <path d="M5 12h13M12.5 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H6M11.5 6l-6 6 6 6" />,
  check: <path d="M4.5 12.5 9.5 17.5 20 6.5" />,
  x: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  send: (
    <>
      <path d="M4 12 20 4l-3.4 16-4.3-6.4z" />
      <path d="M12.3 13.6 20 4" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="3.5" width="6" height="10.5" rx="3" />
      <path d="M5.6 11.5a6.4 6.4 0 0 0 12.8 0M12 18v3M9 21h6" />
    </>
  ),
  volume: (
    <>
      <path d="M11 5 6.5 9H3.5v6h3L11 19z" />
      <path d="M15 8.6a4.8 4.8 0 0 1 0 6.8M17.6 6a8.4 8.4 0 0 1 0 12" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />
      <path d="M15.5 8.5V6.2A1.7 1.7 0 0 0 13.8 4.5H6.2A1.7 1.7 0 0 0 4.5 6.2v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 4h5M7 7l.8 12.1a1.4 1.4 0 0 0 1.4 1.4h5.6a1.4 1.4 0 0 0 1.4-1.4L17 7" />
      <path d="M10.5 11v5M13.5 11v5" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5c.7 4.4 2.6 6.3 7 7-4.4.7-6.3 2.6-7 7-.7-4.4-2.6-6.3-7-7 4.4-.7 6.3-2.6 7-7Z" />
      <path d="M18.5 16.5c.3 1.9 1.1 2.7 3 3-1.9.3-2.7 1.1-3 3-.3-1.9-1.1-2.7-3-3 1.9-.3 2.7-1.1 3-3Z" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.3" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.2" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.3" />
      <path d="M3.9 12h16.2M12 3.7c2.3 2.3 3.5 5.2 3.5 8.3S14.3 18 12 20.3C9.7 18 8.5 15.1 8.5 12S9.7 6 12 3.7Z" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.2" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
    </>
  ),
  quote: <path d="M9 6.5C5.9 8 4 10.6 4 14v3.5h5.5V12H7c.2-2 1.3-3.3 3.3-4.2zm10 0C15.9 8 14 10.6 14 14v3.5h5.5V12H17c.2-2 1.3-3.3 3.3-4.2z" />,
  leaf: (
    <>
      <path d="M5 19c0-7 4.5-13 15-13 0 9-5.2 13-15 13Z" />
      <path d="M5 19c2.5-4 6-7 11-9" />
    </>
  ),
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.8" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20v-1.2A5.3 5.3 0 0 1 10.3 13h3.4A5.3 5.3 0 0 1 19 18.8V20" />
    </>
  ),
}

export type IconName = keyof typeof icons

export function Icon({
  name,
  size = 20,
  className,
  strokeWidth = 1.7,
}: {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name]}
    </svg>
  )
}

export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5.5 12.5v7M10.5 8.5v15M15.5 11v10M20.5 13.5v5M25.5 9.5v13"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
