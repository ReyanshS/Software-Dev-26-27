import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import type { Lang } from '../shared/types'
import { api } from './api'

export type Loader<T> = {
  data: T | null
  setData: Dispatch<SetStateAction<T | null>>
  error: string
  loading: boolean
  reload: () => Promise<void>
}

export function useLoader<T>(path: string | null): Loader<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(Boolean(path))
  const live = useRef(true)

  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])

  const reload = useCallback(async () => {
    if (!path) return
    try {
      const result = await api<T>(path)
      if (!live.current) return
      setData(result)
      setError('')
    } catch (caught) {
      if (!live.current) return
      setError(
        caught instanceof Error ? caught.message : 'Couldn’t load this page.',
      )
    } finally {
      if (live.current) setLoading(false)
    }
  }, [path])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  return { data, setData, error, loading, reload }
}

type SpeechResult = {
  isFinal: boolean
  0: { transcript: string }
}

type SpeechEvent = {
  resultIndex: number
  results: { length: number; [index: number]: SpeechResult }
}

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => SpeechRecognitionLike

type SpeechWindow = Window & {
  SpeechRecognition?: RecognitionConstructor
  webkitSpeechRecognition?: RecognitionConstructor
}

/** Browser speech-to-text. The audio stays in the browser; only text is sent. */
export function useSpeechInput({
  lang,
  onText,
  onFinal,
  onError,
}: {
  lang: Lang
  onText: (text: string) => void
  onFinal?: (text: string) => void
  onError: (message: string) => void
}) {
  const [supported, setSupported] = useState(false)
  const [listening, setListening] = useState(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const finalText = useRef('')
  const textListener = useRef(onText)
  const finalListener = useRef(onFinal)
  const errorListener = useRef(onError)

  useEffect(() => {
    textListener.current = onText
    finalListener.current = onFinal
    errorListener.current = onError
  }, [onText, onFinal, onError])

  useEffect(() => {
    const speechWindow = window as SpeechWindow
    const Recognition =
      speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    setSupported(Boolean(Recognition))
    if (!Recognition) return
    const instance = new Recognition()
    instance.lang = lang === 'es' ? 'es-ES' : 'en-US'
    instance.continuous = false
    instance.interimResults = true
    instance.maxAlternatives = 1
    instance.onresult = (event) => {
      let interim = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) finalText.current += result[0].transcript
        else interim += result[0].transcript
      }
      const next = `${finalText.current}${interim}`.trim()
      if (next) textListener.current(next)
    }
    instance.onerror = (event) => {
      setListening(false)
      if (event.error === 'aborted') return
      const message =
        event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? 'Microphone access was blocked. Allow it in your browser and try again.'
          : event.error === 'no-speech'
            ? 'I didn’t hear anything. Try again.'
            : 'Voice input stopped. Try again.'
      errorListener.current(message)
    }
    instance.onend = () => {
      setListening(false)
      const value = finalText.current.trim()
      if (value) {
        textListener.current(value)
        finalListener.current?.(value)
      }
    }
    recognition.current = instance
    return () => {
      instance.onresult = null
      instance.onerror = null
      instance.onend = null
      instance.abort()
      recognition.current = null
    }
  }, [lang])

  const start = useCallback(() => {
    const instance = recognition.current
    if (!instance || listening) return
    finalText.current = ''
    try {
      instance.lang = lang === 'es' ? 'es-ES' : 'en-US'
      instance.start()
      setListening(true)
    } catch {
      setListening(false)
      errorListener.current('Voice input is already starting. Try again in a moment.')
    }
  }, [lang, listening])

  const stop = useCallback(() => {
    if (!recognition.current) return
    recognition.current.stop()
    setListening(false)
  }, [])

  const cancel = useCallback(() => {
    finalText.current = ''
    setListening(false)
    if (recognition.current) recognition.current.abort()
  }, [])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  return { supported, listening, start, stop, cancel, toggle }
}
