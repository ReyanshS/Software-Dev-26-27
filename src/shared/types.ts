export type Lang = 'en' | 'es'
export type Level = 'beginner' | 'curious' | 'confident'
export type DailyKind = 'word' | 'practice' | 'group'

export type Session = {
  user: { sub: string; name?: string; email?: string } | null
  mode: 'local' | 'freebuff' | 'setup'
  database: boolean
  ai: boolean
}

export type Profile = {
  displayName: string
  known: Lang
  learning: Lang
  level: Level
  goal: number
  xp: number
  streak: number
  createdAt: number
}

export type DayLog = {
  day: string
  xp: number
  flags: number
}

export type Phrase = {
  id: string
  text: string
  translation: string
  /** The language the phrase itself is spoken in. */
  lang: Lang
  source: string
  createdAt: number
}

export type PracticeSession = {
  id: string
  scenario: string
  level: Level
  createdAt: number
  lastAt: number
  exchanges: number
  preview: string | null
}

export type ChatMessage = {
  id: string
  role: 'user' | 'coach'
  content: string
  gloss: string | null
  note: string | null
  source: 'ai' | 'coach' | null
  createdAt: number
}

export type PracticeDetail = {
  session: PracticeSession
  messages: ChatMessage[]
  achieved: string[]
}

export type GroupSummary = {
  id: string
  name: string
  code: string
  scenario: string
  level: Level
  members: number
  lastAt: number
  streak: number
  isHost: boolean
}

export type GroupMember = {
  sub: string
  name: string
  isHost: boolean
  you: boolean
  lastSeen: number
}

export type GroupDetail = {
  group: GroupSummary
  members: GroupMember[]
  prompt: number
  memberStreak: number
}

export type CallMode = 'direct' | 'group' | 'room'
export type CallStatus = 'ringing' | 'active' | 'ended'
export type CallParticipantStatus =
  | 'invited'
  | 'joined'
  | 'declined'
  | 'left'

export type CallParticipant = {
  sub: string
  name: string
  status: CallParticipantStatus
  isStarter: boolean
  you: boolean
}

export type CallSummary = {
  id: string
  roomId: string
  mode: CallMode
  status: CallStatus
  starter: { sub: string; name: string }
  createdAt: number
  participants: CallParticipant[]
  youJoined: boolean
  isStarter: boolean
}

export type Dashboard = {
  profile: Profile
  today: DayLog
  week: DayLog[]
  phraseCount: number
  practiceCount: number
  sessions: PracticeSession[]
  groups: GroupSummary[]
  phrases: Phrase[]
}

export type Progress = {
  profile: Profile
  days: DayLog[]
  phraseCount: number
  callCount: number
  sessionCount: number
  groupCount: number
  exchanges: number
}
