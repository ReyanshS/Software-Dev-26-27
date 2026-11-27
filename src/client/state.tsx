import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Lang, Profile, Session } from '../shared/types'
import { api } from './api'
import { Icon } from './icons'

type Tone = 'warm' | 'good' | 'bad'
type ToastItem = { id: number; message: string; tone: Tone }

type AppValue = {
  session: Session
  profile: Profile
  setProfile: (profile: Profile | null) => void
  refreshProfile: () => Promise<void>
  toast: (message: string, tone?: Tone) => void
  speak: (text: string, lang: Lang) => void
  speaking: string | null
}

const AppContext = createContext<AppValue | null>(null)

export function AppProvider({
  session,
  profile,
  setProfile,
  children,
}: {
  session: Session
  profile: Profile
  setProfile: (profile: Profile | null) => void
  children: ReactNode
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [speaking, setSpeaking] = useState<string | null>(null)
  const nextId = useRef(0)

  const toast = useCallback((message: string, tone: Tone = 'warm') => {
    nextId.current += 1
    const id = nextId.current
    setToasts((current) => [...current.slice(-2), { id, message, tone }])
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id))
    }, 3600)
  }, [])

  const refreshProfile = useCallback(async () => {
    try {
      const result = await api<{ profile: Profile | null }>('/api/profile')
      if (result.profile) setProfile(result.profile)
    } catch {
      // A quiet refresh is allowed to fail; the next action retries.
    }
  }, [setProfile])

  const speak = useCallback(
    (text: string, lang: Lang) => {
      if (!('speechSynthesis' in window)) {
        toast('Speech isn’t available in this browser.', 'warm')
        return
      }
      const synth = window.speechSynthesis
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang === 'es' ? 'es-ES' : 'en-US'
      utterance.rate = 0.92
      const prefix = lang === 'es' ? 'es' : 'en'
      const voice = synth
        .getVoices()
        .find((candidate) => candidate.lang.toLowerCase().startsWith(prefix))
      if (voice) utterance.voice = voice
      utterance.onend = () => setSpeaking(null)
      utterance.onerror = () => setSpeaking(null)
      setSpeaking(text)
      synth.speak(utterance)
    },
    [toast],
  )

  const value = useMemo(
    () => ({ session, profile, setProfile, refreshProfile, toast, speak, speaking }),
    [session, profile, setProfile, refreshProfile, toast, speak, speaking],
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={`toast toast-${item.tone}`} role="status">
            <Icon
              name={item.tone === 'good' ? 'check' : item.tone === 'bad' ? 'x' : 'sparkle'}
              size={16}
            />
            <span>{item.message}</span>
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}

export function useApp(): AppValue {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp needs AppProvider')
  return value
}
