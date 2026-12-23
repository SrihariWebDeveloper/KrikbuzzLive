import { WebSocket, WebSocketServer } from 'ws'
import { Ball } from '../models/Ball.js'
import { Match } from '../models/Match.js'

const WS_PATH = '/ws'
const HEARTBEAT_INTERVAL_MS = 30000

// Map<matchId, Set<ClientState>>
const matchRooms = new Map()

let wssInstance = null
let heartbeatTimer = null

const getOrCreateRoom = (matchId) => {
  if (!matchRooms.has(matchId)) {
    matchRooms.set(matchId, new Set())
  }
  return matchRooms.get(matchId)
}

const removeClientFromRoom = (client) => {
  if (!client?.matchId) return
  const room = matchRooms.get(client.matchId)
  if (!room) return

  room.delete(client)
  if (room.size === 0) {
    matchRooms.delete(client.matchId)
  }
}

const safeSendJson = (ws, payload) => {
  if (ws.readyState !== WebSocket.OPEN) return false
  try {
    ws.send(JSON.stringify(payload))
    return true
  } catch (error) {
    console.error('WebSocket send failed:', error.message)
    return false
  }
}

const formatBallMessage = (matchId, ball) => ({
  type: 'ball',
  seq: ball.seq,
  matchId,
  ball,
})

const parseSinceParam = (rawValue) => {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return 0
  }
  const parsed = Number(rawValue)
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null
  }
  return Math.floor(parsed)
}

/**
 * Broadcasts a newly stored delivery to all clients watching `matchId`.
 * Clients still replaying missed history buffer live messages so replay and
 * live delivery never create a gap, race condition, or out-of-order frame.
 */
export const broadcastBall = (matchId, ball) => {
  const room = matchRooms.get(matchId)
  if (!room || room.size === 0 || !ball || typeof ball.seq !== 'number') {
    return 0
  }

  let sentCount = 0
  for (const client of room) {
    if (client.ws.readyState !== WebSocket.OPEN) {
      continue
    }

    if (client.replaying) {
      client.liveBuffer.push(ball)
      continue
    }

    if (ball.seq <= client.lastSentSeq) {
      continue
    }

    const ok = safeSendJson(client.ws, formatBallMessage(matchId, ball))
    if (ok) {
      client.lastSentSeq = ball.seq
      sentCount += 1
    }
  }

  return sentCount
}

/**
 * Broadcasts auxiliary real-time events (fan chat, async AI commentary,
 * leaderboard updates) without interfering with ball replay sequence state.
 */
export const broadcastMatchEvent = (matchId, payload) => {
  const room = matchRooms.get(matchId)
  if (!room || room.size === 0 || !payload?.type) {
    return 0
  }

  let sentCount = 0
  for (const client of room) {
    if (client.ws.readyState !== WebSocket.OPEN) {
      continue
    }
    if (safeSendJson(client.ws, payload)) {
      sentCount += 1
    }
  }

  return sentCount
}

export const getConnectedClientCount = (matchId = null) => {
  if (matchId) {
    return matchRooms.get(matchId)?.size || 0
  }
  let total = 0
  for (const room of matchRooms.values()) {
    total += room.size
  }
  return total
}

const handleConnection = async (ws, req) => {
  ws.isAlive = true
  ws.on('pong', () => {
    ws.isAlive = true
  })

  let requestUrl
  try {
    requestUrl = new URL(req.url || '/', 'http://localhost')
  } catch {
    safeSendJson(ws, { type: 'error', message: 'Invalid WebSocket request URL.' })
    ws.close(1008, 'Invalid URL')
    return
  }

  const matchId = (requestUrl.searchParams.get('matchId') || '').trim()
  const since = parseSinceParam(requestUrl.searchParams.get('since'))

  if (!matchId) {
    safeSendJson(ws, { type: 'error', message: 'Query parameter "matchId" is required.' })
    ws.close(1008, 'matchId required')
    return
  }

  if (since === null) {
    safeSendJson(ws, {
      type: 'error',
      message: 'Query parameter "since" must be a non-negative number.',
    })
    ws.close(1008, 'Invalid since parameter')
    return
  }

  // Register the client BEFORE any async DB query so live deliveries that
  // arrive while replay is in progress are safely buffered in `liveBuffer`.
  const client = {
    ws,
    matchId,
    replaying: true,
    lastSentSeq: since,
    liveBuffer: [],
    closed: false,
  }

  getOrCreateRoom(matchId).add(client)

  ws.on('close', () => {
    client.closed = true
    client.liveBuffer = []
    removeClientFromRoom(client)
  })

  ws.on('error', (error) => {
    console.error(`WebSocket client error for match '${matchId}':`, error.message)
    client.closed = true
    client.liveBuffer = []
    removeClientFromRoom(client)
  })

  try {
    const match = await Match.findOne({ matchId }).lean()
    if (!match) {
      safeSendJson(ws, { type: 'error', message: `Match '${matchId}' not found.` })
      removeClientFromRoom(client)
      ws.close(1008, 'Match not found')
      return
    }

    if (client.closed || ws.readyState !== WebSocket.OPEN) {
      return
    }

    // 1. Replay every stored missed delivery in ascending sequence order.
    const missedBalls = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .lean()

    if (client.closed || ws.readyState !== WebSocket.OPEN) {
      return
    }

    let replayedCount = 0
    for (const ball of missedBalls) {
      if (ball.seq <= client.lastSentSeq) {
        continue
      }
      const ok = safeSendJson(ws, formatBallMessage(matchId, ball))
      if (!ok) {
        return
      }
      client.lastSentSeq = ball.seq
      replayedCount += 1
    }

    // 2. Drain any live deliveries buffered while replay was running.
    // Sorting + checking `lastSentSeq` eliminates duplicates, gaps, and out-of-order frames.
    while (client.liveBuffer.length > 0) {
      const batch = client.liveBuffer
      client.liveBuffer = []
      batch.sort((a, b) => a.seq - b.seq)

      for (const ball of batch) {
        if (ball.seq <= client.lastSentSeq) {
          continue
        }
        const ok = safeSendJson(ws, formatBallMessage(matchId, ball))
        if (!ok) {
          return
        }
        client.lastSentSeq = ball.seq
        replayedCount += 1
      }
    }

    // 3. Switch client into direct live streaming mode.
    client.replaying = false

    safeSendJson(ws, {
      type: 'replay_complete',
      matchId,
      since,
      lastSeq: client.lastSentSeq,
      replayedCount,
    })
  } catch (error) {
    console.error(`WebSocket replay error for match '${matchId}':`, error.message)
    safeSendJson(ws, { type: 'error', message: 'Failed to replay match deliveries.' })
    removeClientFromRoom(client)
    if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
      ws.close(1011, 'Replay failed')
    }
  }
}

export const initWebSocketServer = (httpServer) => {
  if (wssInstance) {
    return wssInstance
  }

  const wss = new WebSocketServer({
    server: httpServer,
    path: WS_PATH,
  })

  wss.on('connection', (ws, req) => {
    handleConnection(ws, req)
  })

  wss.on('error', (error) => {
    console.error('WebSocketServer error:', error.message)
  })

  heartbeatTimer = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate()
        continue
      }
      ws.isAlive = false
      try {
        ws.ping()
      } catch {
        ws.terminate()
      }
    }
  }, HEARTBEAT_INTERVAL_MS)

  if (typeof heartbeatTimer.unref === 'function') {
    heartbeatTimer.unref()
  }

  wssInstance = wss
  return wss
}

export const closeWebSocketServer = () =>
  new Promise((resolve) => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }

    matchRooms.clear()

    if (!wssInstance) {
      resolve()
      return
    }

    const wss = wssInstance
    wssInstance = null

    for (const ws of wss.clients) {
      try {
        ws.terminate()
      } catch {
        // Ignore termination errors during shutdown.
      }
    }

    wss.close(() => resolve())
  })
