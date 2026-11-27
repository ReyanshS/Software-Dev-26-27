import { useCallback, useEffect, useRef, useState } from 'react'
import type { CallSummary, Session } from '../shared/types'
import { api } from './api'

type SignalKind = 'offer' | 'answer' | 'ice'
type Signal = {
  seq: number
  from: string
  kind: SignalKind
  payload: string
}

type PeerState = {
  connection: RTCPeerConnection
  pending: RTCIceCandidateInit[]
  offered: boolean
}

const ICE_SERVERS: RTCIceServer[] = [
  {
    urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'],
  },
]

export function useRoomCall({
  roomId,
  session,
  onError,
}: {
  roomId: string
  session: Session
  onError: (message: string) => void
}) {
  const mySub = session.user?.sub ?? ''
  const [call, setCall] = useState<CallSummary | null>(null)
  const [incoming, setIncoming] = useState<CallSummary | null>(null)
  const [starting, setStarting] = useState(false)
  const [answering, setAnswering] = useState(false)
  const [muted, setMuted] = useState(false)
  const [mediaReady, setMediaReady] = useState(false)
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>(
    {},
  )
  const callRef = useRef<CallSummary | null>(null)
  const localStream = useRef<MediaStream | null>(null)
  const peers = useRef(new Map<string, PeerState>())
  const cursor = useRef(0)
  const signalBusy = useRef(false)
  const actionBusy = useRef(false)
  const mounted = useRef(true)
  const errorRef = useRef(onError)
  errorRef.current = onError

  const applyCall = useCallback((next: CallSummary | null) => {
    if (next?.id !== callRef.current?.id) cursor.current = 0
    callRef.current = next
    setCall(next)
  }, [])

  const clearPeers = useCallback(() => {
    for (const peer of peers.current.values()) peer.connection.close()
    peers.current.clear()
    if (mounted.current) setRemoteStreams({})
  }, [])

  const releaseMedia = useCallback(() => {
    clearPeers()
    localStream.current?.getTracks().forEach((track) => track.stop())
    localStream.current = null
    if (mounted.current) {
      setMediaReady(false)
      setMuted(false)
    }
  }, [clearPeers])

  const ensureMic = useCallback(async (): Promise<MediaStream | null> => {
    if (localStream.current) return localStream.current
    if (!navigator.mediaDevices?.getUserMedia) {
      errorRef.current('This browser cannot open a microphone for calls.')
      return null
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop())
        return null
      }
      localStream.current = stream
      setMediaReady(true)
      setMuted(false)
      return stream
    } catch (caught) {
      const name = caught instanceof DOMException ? caught.name : ''
      errorRef.current(
        name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in your browser and try again.'
          : 'Could not reach your microphone. Check that one is connected.',
      )
      return null
    }
  }, [])

  const sendSignal = useCallback(
    async (to: string, kind: SignalKind, payload: string) => {
      const active = callRef.current
      if (!active) return
      try {
        await api(`/api/calls/${active.id}/signals`, {
          method: 'POST',
          json: { to, kind, payload },
        })
      } catch {
        // The other person may have left between the offer and the signal.
      }
    },
    [],
  )

  const ensurePeer = useCallback(
    (peerSub: string): PeerState => {
      const existing = peers.current.get(peerSub)
      if (existing) return existing
      const connection = new RTCPeerConnection({ iceServers: ICE_SERVERS })
      const state: PeerState = { connection, pending: [], offered: false }
      peers.current.set(peerSub, state)
      const stream = localStream.current
      if (stream) {
        for (const track of stream.getTracks()) connection.addTrack(track, stream)
      }
      connection.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(peerSub, 'ice', JSON.stringify(event.candidate))
        }
      }
      connection.ontrack = (event) => {
        const [stream] = event.streams
        if (stream && mounted.current) {
          setRemoteStreams((current) => ({ ...current, [peerSub]: stream }))
        }
      }
      connection.onconnectionstatechange = () => {
        if (connection.connectionState === 'failed') {
          connection.close()
          peers.current.delete(peerSub)
          if (mounted.current) {
            setRemoteStreams((current) => {
              const next = { ...current }
              delete next[peerSub]
              return next
            })
          }
        }
      }
      return state
    },
    [sendSignal],
  )

  const flushIce = useCallback(async (state: PeerState) => {
    const queued = state.pending.splice(0)
    for (const candidate of queued) {
      await state.connection.addIceCandidate(candidate).catch(() => {})
    }
  }, [])

  const handleSignal = useCallback(
    async (signal: Signal) => {
      try {
        const state = ensurePeer(signal.from)
        if (signal.kind === 'ice') {
          const candidate = JSON.parse(signal.payload) as RTCIceCandidateInit
          if (state.connection.remoteDescription) {
            await state.connection.addIceCandidate(candidate).catch(() => {})
          } else {
            state.pending.push(candidate)
          }
          return
        }
        const description = JSON.parse(
          signal.payload,
        ) as RTCSessionDescriptionInit
        if (signal.kind === 'offer') {
          await state.connection.setRemoteDescription(description)
          await flushIce(state)
          const answer = await state.connection.createAnswer()
          await state.connection.setLocalDescription(answer)
          await sendSignal(signal.from, 'answer', JSON.stringify(answer))
        } else if (state.connection.signalingState === 'have-local-offer') {
          await state.connection.setRemoteDescription(description)
          await flushIce(state)
        }
      } catch {
        // A stale offer is safe to ignore; the next poll retries the call.
      }
    },
    [ensurePeer, flushIce, sendSignal],
  )

  const syncPeers = useCallback(
    (active: CallSummary) => {
      if (!mediaReady) return
      const viewer =
        mySub ||
        active.participants.find((participant) => participant.you)?.sub ||
        ''
      const joined = active.participants.filter(
        (participant) =>
          participant.status === 'joined' && participant.sub !== viewer,
      )
      const joinedSubs = new Set(joined.map((participant) => participant.sub))
      for (const [sub, state] of peers.current) {
        if (!joinedSubs.has(sub)) {
          state.connection.close()
          peers.current.delete(sub)
          if (mounted.current) {
            setRemoteStreams((current) => {
              const next = { ...current }
              delete next[sub]
              return next
            })
          }
        }
      }
      for (const participant of joined) {
        const state = ensurePeer(participant.sub)
        if (
          !state.offered &&
          viewer &&
          viewer < participant.sub &&
          state.connection.signalingState === 'stable'
        ) {
          state.offered = true
          void (async () => {
            const offer = await state.connection.createOffer()
            await state.connection.setLocalDescription(offer)
            await sendSignal(participant.sub, 'offer', JSON.stringify(offer))
          })().catch(() => {
            state.offered = false
          })
        }
      }
    },
    [ensurePeer, mediaReady, mySub, sendSignal],
  )

  // Watch the room for incoming calls and for changed participant status.
  useEffect(() => {
    let live = true
    async function tick() {
      if (document.visibilityState !== 'visible') return
      try {
        const result = await api<{ call: CallSummary | null }>(
          `/api/groups/${roomId}/call`,
        )
        if (!live) return
        if (!result.call || result.call.status === 'ended') {
          if (callRef.current) {
            applyCall(null)
            releaseMedia()
          }
          setIncoming(null)
          return
        }
        const me = result.call.participants.find((item) => item.you)
        if (me?.status === 'joined') {
          applyCall(result.call)
          setIncoming(null)
        } else if (me?.status === 'invited') {
          setIncoming(result.call)
        }
      } catch {
        // A room poll may miss; the next tick retries.
      }
    }
    void tick()
    const timer = window.setInterval(() => void tick(), 2000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      live = false
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [applyCall, releaseMedia, roomId])

  // Keep the local call summary current and prove this tab is still alive.
  useEffect(() => {
    const id = call?.id
    if (!id) return
    let live = true
    async function tick() {
      try {
        const result = await api<{ call: CallSummary }>(`/api/calls/${id}`)
        if (!live) return
        if (result.call.status === 'ended') {
          applyCall(null)
          setIncoming(null)
          releaseMedia()
          return
        }
        applyCall(result.call)
      } catch {
        if (!live) return
        applyCall(null)
        releaseMedia()
      }
    }
    void tick()
    const timer = window.setInterval(() => void tick(), 2000)
    return () => {
      live = false
      window.clearInterval(timer)
    }
  }, [applyCall, call?.id, releaseMedia])

  // WebRTC offers, answers and ICE candidates travel through D1.
  useEffect(() => {
    const id = call?.id
    if (!id || !mediaReady || call?.status === 'ended') return
    let live = true
    async function tick() {
      if (signalBusy.current) return
      signalBusy.current = true
      try {
        const result = await api<{ signals: Signal[] }>(
          `/api/calls/${id}/signals?after=${cursor.current}`,
        )
        if (!live) return
        for (const signal of result.signals) {
          cursor.current = Math.max(cursor.current, signal.seq)
          await handleSignal(signal)
        }
      } catch {
        // Signaling is retried on the next tick.
      } finally {
        signalBusy.current = false
      }
    }
    void tick()
    const timer = window.setInterval(() => void tick(), 600)
    return () => {
      live = false
      window.clearInterval(timer)
    }
  }, [call?.id, call?.status, handleSignal, mediaReady])

  useEffect(() => {
    if (call && mediaReady && call.status !== 'ended') syncPeers(call)
  }, [call, mediaReady, syncPeers])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      const active = callRef.current
      if (active) {
        void fetch(`/api/calls/${active.id}/leave`, {
          method: 'POST',
          credentials: 'same-origin',
          keepalive: true,
        }).catch(() => {})
      }
      localStream.current?.getTracks().forEach((track) => track.stop())
      for (const peer of peers.current.values()) peer.connection.close()
      peers.current.clear()
    }
  }, [])

  const start = useCallback(
    async (subs: string[]) => {
      if (actionBusy.current || starting || callRef.current || !subs.length)
        return
      actionBusy.current = true
      setStarting(true)
      const stream = await ensureMic()
      if (!stream) {
        actionBusy.current = false
        setStarting(false)
        return
      }
      try {
        const result = await api<{ call: CallSummary }>(
          `/api/groups/${roomId}/calls`,
          { method: 'POST', json: { subs } },
        )
        applyCall(result.call)
        setIncoming(null)
      } catch (caught) {
        errorRef.current(
          caught instanceof Error ? caught.message : 'Could not start the call.',
        )
        releaseMedia()
      } finally {
        actionBusy.current = false
        setStarting(false)
      }
    },
    [applyCall, ensureMic, releaseMedia, roomId, starting],
  )

  const accept = useCallback(async () => {
    if (actionBusy.current || !incoming || answering) return
    actionBusy.current = true
    setAnswering(true)
    const stream = await ensureMic()
    if (!stream) {
      actionBusy.current = false
      setAnswering(false)
      return
    }
    try {
      const result = await api<{ call: CallSummary | null }>(
        `/api/calls/${incoming.id}/answer`,
        { method: 'POST', json: { accept: true } },
      )
      if (result.call) applyCall(result.call)
      setIncoming(null)
    } catch (caught) {
      errorRef.current(
        caught instanceof Error ? caught.message : 'Could not join the call.',
      )
      releaseMedia()
    } finally {
      actionBusy.current = false
      setAnswering(false)
    }
  }, [answering, applyCall, ensureMic, incoming, releaseMedia])

  const decline = useCallback(async () => {
    if (actionBusy.current || !incoming || answering) return
    actionBusy.current = true
    const id = incoming.id
    setAnswering(true)
    setIncoming(null)
    try {
      await api(`/api/calls/${id}/answer`, {
        method: 'POST',
        json: { accept: false },
      })
    } catch {
      // The ring may already have expired.
    } finally {
      actionBusy.current = false
      setAnswering(false)
    }
  }, [answering, incoming])

  const leave = useCallback(async () => {
    const active = callRef.current
    const ring = incoming
    applyCall(null)
    setIncoming(null)
    releaseMedia()
    if (ring) {
      try {
        await api(`/api/calls/${ring.id}/answer`, {
          method: 'POST',
          json: { accept: false },
        })
      } catch {
        // The ring may already have expired.
      }
      return
    }
    if (active) {
      try {
        await api(`/api/calls/${active.id}/leave`, { method: 'POST' })
      } catch {
        // The call may have ended already.
      }
    }
  }, [applyCall, incoming, releaseMedia])

  const end = useCallback(async () => {
    const active = callRef.current
    applyCall(null)
    setIncoming(null)
    releaseMedia()
    if (active) {
      try {
        await api(
          active.isStarter
            ? `/api/calls/${active.id}/end`
            : `/api/calls/${active.id}/leave`,
          { method: 'POST' },
        )
      } catch {
        // The call may have ended already.
      }
    }
  }, [applyCall, releaseMedia])

  const toggleMute = useCallback(() => {
    const next = !muted
    localStream.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next
    })
    setMuted(next)
  }, [muted])

  return {
    call,
    incoming,
    starting,
    answering,
    muted,
    mediaReady,
    remoteStreams,
    start,
    accept,
    decline,
    leave,
    end,
    toggleMute,
    enableMic: ensureMic,
  }
}
