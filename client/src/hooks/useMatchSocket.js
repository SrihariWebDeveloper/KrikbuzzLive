import { useEffect, useRef, useState } from 'react'

const INITIAL_BACKOFF_MS = 1000
const MAX_BACKOFF_MS = 10000

const getWebSocketBaseUrl = () => {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL.replace(/\/+$/, '')
  }

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
  try {
    const parsed = new URL(apiUrl)
    parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:'
    parsed.pathname = '/ws'
    parsed.search = ''
    parsed.hash = ''
    return parsed.toString()
  } catch {
    return 'ws://localhost:5000/ws'
  }
}

export const buildMatchWsUrl = (matchId, since = 0) => {
  const base = getWebSocketBaseUrl()
  const safeSince = Number.isFinite(since) && since >= 0 ? Math.floor(since) : 0
  return `${base}?matchId=${encodeURIComponent(matchId)}&since=${safeSince}`
}

/**
 * Connects to `/ws?matchId=<id>&since=<lastSeq>`, handles replay completion,
 * and automatically reconnects with exponential backoff from the last
 * processed sequence number.
 */
export const useMatchSocket = ({
  matchId,
  enabled = true,
  getLastSeq,
  onBall,
  onCommentary,
  onChat,
  onLeaderboardUpdate,
  onReplayComplete,
  onServerError,
}) => {
  const [connectionState, setConnectionState] = useState('disconnected')
  const [reconnectAttempt, setReconnectAttempt] = useState(0)
  const [lastError, setLastError] = useState('')

  const callbacksRef = useRef({
    getLastSeq,
    onBall,
    onCommentary,
    onChat,
    onLeaderboardUpdate,
    onReplayComplete,
    onServerError,
  })
  useEffect(() => {
    callbacksRef.current = {
      getLastSeq,
      onBall,
      onCommentary,
      onChat,
      onLeaderboardUpdate,
      onReplayComplete,
      onServerError,
    }
  }, [
    getLastSeq,
    onBall,
    onCommentary,
    onChat,
    onLeaderboardUpdate,
    onReplayComplete,
    onServerError,
  ])

  useEffect(() => {
    if (!enabled || !matchId) {
      setConnectionState('disconnected')
      return undefined
    }

    let ws = null
    let reconnectTimer = null
    let intentionalClose = false
    let attempt = 0

    const scheduleReconnect = () => {
      if (intentionalClose) return

      attempt += 1
      const delay = Math.min(INITIAL_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS)
      setReconnectAttempt(attempt)
      setConnectionState('reconnecting')

      reconnectTimer = window.setTimeout(() => {
        connect()
      }, delay)
    }

    const connect = () => {
      if (intentionalClose) return

      const since = callbacksRef.current.getLastSeq?.() || 0
      const url = buildMatchWsUrl(matchId, since)

      setConnectionState(attempt > 0 ? 'reconnecting' : 'connecting')

      try {
        ws = new WebSocket(url)
      } catch (err) {
        setLastError(err?.message || 'Unable to open WebSocket connection.')
        scheduleReconnect()
        return
      }

      ws.onopen = () => {
        if (intentionalClose) {
          ws.close()
          return
        }
        setLastError('')
        setConnectionState('replaying')
      }

      ws.onmessage = (event) => {
        let payload
        try {
          payload = JSON.parse(event.data)
        } catch {
          return
        }

        if (payload?.type === 'ball' && payload.ball && typeof payload.seq === 'number') {
          callbacksRef.current.onBall?.(payload)
          return
        }

        if (payload?.type === 'commentary' && typeof payload.seq === 'number') {
          callbacksRef.current.onCommentary?.(payload)
          return
        }

        if (payload?.type === 'chat' && payload.message) {
          callbacksRef.current.onChat?.(payload)
          return
        }

        if (payload?.type === 'leaderboard_update') {
          callbacksRef.current.onLeaderboardUpdate?.(payload)
          return
        }

        if (payload?.type === 'replay_complete') {
          attempt = 0
          setReconnectAttempt(0)
          setConnectionState('connected')
          callbacksRef.current.onReplayComplete?.(payload)
          return
        }

        if (payload?.type === 'error') {
          const message = payload.message || 'WebSocket error reported by server.'
          setLastError(message)
          callbacksRef.current.onServerError?.(message)
        }
      }

      ws.onerror = () => {
        setLastError('Real-time connection interrupted.')
      }

      ws.onclose = (event) => {
        if (intentionalClose) {
          setConnectionState('disconnected')
          return
        }
        // Policy violation (e.g. invalid matchId) should not loop endlessly.
        if (event.code === 1008) {
          setConnectionState('disconnected')
          return
        }
        scheduleReconnect()
      }
    }

    connect()

    return () => {
      intentionalClose = true
      if (reconnectTimer) {
        window.clearTimeout(reconnectTimer)
      }
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        ws.close(1000, 'Client navigated away')
      }
      setConnectionState('disconnected')
    }
  }, [matchId, enabled])

  return {
    connectionState,
    reconnectAttempt,
    lastError,
  }
}
