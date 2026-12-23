import http from 'http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket } from 'ws'
import { createApp } from '../app.js'
import { Ball } from '../models/Ball.js'
import { Innings } from '../models/Innings.js'
import { Match } from '../models/Match.js'
import { Player } from '../models/Player.js'
import { recordNextBall } from '../services/matchService.js'
import {
  broadcastBall,
  closeWebSocketServer,
  getConnectedClientCount,
  initWebSocketServer,
} from '../sockets/matchSocket.js'

const makeQuery = (result) => ({
  sort: () => makeQuery(result),
  lean: async () => (typeof result === 'function' ? result() : result),
  then: (resolve, reject) =>
    Promise.resolve(typeof result === 'function' ? result() : result).then(resolve, reject),
})

const makeMatchDoc = (matchStore, data) => ({
  ...data,
  async save() {
    matchStore.set(this.matchId, {
      matchId: this.matchId,
      title: this.title,
      format: this.format,
      venue: this.venue,
      oversLimit: this.oversLimit,
      teamA: this.teamA,
      teamB: this.teamB,
      status: this.status,
      currentInnings: this.currentInnings,
      simulatorRunning: this.simulatorRunning,
      lastSeq: this.lastSeq,
      winner: this.winner,
    })
    return this
  },
  toObject() {
    return { ...this }
  },
})

const startTestServer = async () => {
  const app = createApp()
  const server = http.createServer(app)
  initWebSocketServer(server)

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  return { server, port, wsBase: `ws://127.0.0.1:${port}/ws` }
}

const stopTestServer = async (server) => {
  await closeWebSocketServer()
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
}

const connectWs = (url) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    const messages = []

    ws.on('message', (raw) => {
      messages.push(JSON.parse(raw.toString()))
    })

    const onOpen = () => {
      ws.off('error', onError)
      resolve({ ws, messages })
    }
    const onError = (err) => {
      ws.off('open', onOpen)
      reject(err)
    }

    ws.once('open', onOpen)
    ws.once('error', onError)
  })

const waitForMessage = (messages, predicate, timeoutMs = 2000) =>
  new Promise((resolve, reject) => {
    const started = Date.now()
    const check = () => {
      const match = messages.find(predicate)
      if (match) {
        resolve(match)
        return
      }
      if (Date.now() - started > timeoutMs) {
        reject(new Error(`Timed out waiting for WebSocket message. Received: ${JSON.stringify(messages)}`))
        return
      }
      setTimeout(check, 15)
    }
    check()
  })

const closeWs = (ws) =>
  new Promise((resolve) => {
    if (!ws || ws.readyState === WebSocket.CLOSED) {
      resolve()
      return
    }
    ws.once('close', resolve)
    ws.close()
  })

describe('Day 3 — WebSocket Real-Time Match Updates & Replay', () => {
  let server = null
  let wsBase = ''
  let matchStore = new Map()
  let ballStore = []

  beforeEach(async () => {
    vi.restoreAllMocks()
    matchStore = new Map([
      [
        'demo',
        {
          matchId: 'demo',
          title: 'India XI vs Australia XI',
          format: 'T20',
          venue: 'Krikbuzz Stadium',
          oversLimit: 20,
          teamA: 'India XI',
          teamB: 'Australia XI',
          status: 'LIVE',
          currentInnings: 1,
          simulatorRunning: true,
          lastSeq: 0,
          winner: null,
        },
      ],
    ])
    ballStore = []

    vi.spyOn(Match, 'findOne').mockImplementation((query) => {
      const m = matchStore.get(query.matchId)
      return makeQuery(m ? makeMatchDoc(matchStore, m) : null)
    })
    vi.spyOn(Innings, 'updateOne').mockResolvedValue({ modifiedCount: 1 })
    vi.spyOn(Player, 'find').mockImplementation(() =>
      makeQuery([
        { team: 'India XI', name: 'Rohit Sharma', battingOrder: 1 },
        { team: 'India XI', name: 'Shubman Gill', battingOrder: 2 },
        { team: 'India XI', name: 'Virat Kohli', battingOrder: 3 },
        { team: 'Australia XI', name: 'Pat Cummins', battingOrder: 1 },
      ])
    )
    vi.spyOn(Ball, 'find').mockImplementation((query) => {
      let result = ballStore.filter((b) => b.matchId === query.matchId)
      if (query.seq && typeof query.seq.$gt === 'number') {
        result = result.filter((b) => b.seq > query.seq.$gt)
      }
      result = [...result].sort((a, b) => a.seq - b.seq)
      return makeQuery(result)
    })
    vi.spyOn(Ball, 'create').mockImplementation(async (payload) => {
      const saved = { ...payload, createdAt: new Date().toISOString() }
      ballStore.push(saved)
      return {
        ...saved,
        toObject: () => ({ ...saved }),
      }
    })

    const started = await startTestServer()
    server = started.server
    wsBase = started.wsBase
  })

  afterEach(async () => {
    await stopTestServer(server)
    server = null
  })

  it('broadcasts each newly stored delivery to multiple connected clients in exact format', async () => {
    const clientA = await connectWs(`${wsBase}?matchId=demo&since=0`)
    const clientB = await connectWs(`${wsBase}?matchId=demo&since=0`)

    await waitForMessage(clientA.messages, (m) => m.type === 'replay_complete')
    await waitForMessage(clientB.messages, (m) => m.type === 'replay_complete')
    expect(getConnectedClientCount('demo')).toBe(2)

    const result = await recordNextBall('demo', 'four')
    expect(result.skipped).toBe(false)
    expect(result.ball.seq).toBe(1)

    const msgA = await waitForMessage(clientA.messages, (m) => m.type === 'ball' && m.seq === 1)
    const msgB = await waitForMessage(clientB.messages, (m) => m.type === 'ball' && m.seq === 1)

    expect(msgA).toEqual({
      type: 'ball',
      seq: 1,
      matchId: 'demo',
      ball: expect.objectContaining({
        seq: 1,
        matchId: 'demo',
        outcomeType: 'four',
        totalRuns: 4,
      }),
    })
    expect(msgB.seq).toBe(1)
    expect(msgB.matchId).toBe('demo')

    // Store-before-broadcast guarantee: ball is already persisted.
    expect(ballStore.some((b) => b.seq === 1)).toBe(true)

    await closeWs(clientA.ws)
    await closeWs(clientB.ws)
  })

  it('replays missed deliveries in ascending order after disconnect with zero duplicates', async () => {
    const clientA = await connectWs(`${wsBase}?matchId=demo&since=0`)
    const clientB = await connectWs(`${wsBase}?matchId=demo&since=0`)

    await waitForMessage(clientA.messages, (m) => m.type === 'replay_complete')
    await waitForMessage(clientB.messages, (m) => m.type === 'replay_complete')

    await recordNextBall('demo', 'single')
    await waitForMessage(clientA.messages, (m) => m.type === 'ball' && m.seq === 1)
    await waitForMessage(clientB.messages, (m) => m.type === 'ball' && m.seq === 1)

    // Disconnect clientB after seq 1.
    await closeWs(clientB.ws)

    // Record 3 deliveries while clientB is disconnected.
    await recordNextBall('demo', 'two')
    await recordNextBall('demo', 'six')
    await recordNextBall('demo', 'wicket')

    // clientA stays live and receives seq 2, 3, 4.
    await waitForMessage(clientA.messages, (m) => m.type === 'ball' && m.seq === 4)
    const seqsA = clientA.messages.filter((m) => m.type === 'ball').map((m) => m.seq)
    expect(seqsA).toEqual([1, 2, 3, 4])

    // Reconnect clientB with since=1.
    const clientBReconnected = await connectWs(`${wsBase}?matchId=demo&since=1`)
    const replayDone = await waitForMessage(
      clientBReconnected.messages,
      (m) => m.type === 'replay_complete'
    )
    expect(replayDone.replayedCount).toBe(3)
    expect(replayDone.lastSeq).toBe(4)

    // Record a new live ball after replay finishes.
    await recordNextBall('demo', 'dot')
    await waitForMessage(clientBReconnected.messages, (m) => m.type === 'ball' && m.seq === 5)

    const seqsB = clientBReconnected.messages.filter((m) => m.type === 'ball').map((m) => m.seq)
    expect(seqsB).toEqual([2, 3, 4, 5])
    expect(new Set(seqsB).size).toBe(seqsB.length)

    await closeWs(clientA.ws)
    await closeWs(clientBReconnected.ws)
  })

  it('buffers live deliveries during async replay so there is no gap or out-of-order frame', async () => {
    await recordNextBall('demo', 'single') // seq 1
    await recordNextBall('demo', 'four') // seq 2

    // Delay the DB replay query so a live ball arrives while replay is in progress.
    let releaseReplayQuery
    const replayPromise = new Promise((resolve) => {
      releaseReplayQuery = resolve
    })

    const originalBallFind = Ball.find
    vi.spyOn(Ball, 'find').mockImplementation((query) => {
      if (query.seq && typeof query.seq.$gt === 'number') {
        const snapshot = ballStore
          .filter((b) => b.matchId === query.matchId && b.seq > query.seq.$gt)
          .sort((a, b) => a.seq - b.seq)
        return makeQuery(async () => {
          await replayPromise
          return snapshot
        })
      }
      return originalBallFind(query)
    })

    const client = await connectWs(`${wsBase}?matchId=demo&since=0`)

    // Wait briefly so handleConnection is paused inside replay query.
    await new Promise((resolve) => setTimeout(resolve, 40))

    // Broadcast a live ball (seq 3) while replay is still running.
    const liveBall = {
      matchId: 'demo',
      seq: 3,
      innings: 1,
      over: 0,
      ballInOver: 3,
      overLabel: '0.3',
      striker: 'Rohit Sharma',
      nonStriker: 'Shubman Gill',
      bowler: 'Pat Cummins',
      outcomeType: 'six',
      runsBat: 6,
      runsExtra: 0,
      totalRuns: 6,
      isLegal: true,
      isWicket: false,
      wicketType: null,
      dismissedBatter: null,
      commentary: 'Pat Cummins to Rohit Sharma, SIX!',
    }
    ballStore.push(liveBall)
    broadcastBall('demo', liveBall)

    // Now allow the replay query (which only had [1, 2]) to resolve.
    releaseReplayQuery()

    await waitForMessage(client.messages, (m) => m.type === 'replay_complete')

    const ballSeqs = client.messages.filter((m) => m.type === 'ball').map((m) => m.seq)
    expect(ballSeqs).toEqual([1, 2, 3])
    expect(new Set(ballSeqs).size).toBe(3)

    await closeWs(client.ws)
  })

  it('preserves stored history across a simulated backend restart', async () => {
    await recordNextBall('demo', 'four') // seq 1
    await recordNextBall('demo', 'single') // seq 2

    // Simulate backend restart: close HTTP+WS server, reset in-memory lastSeq, keep ballStore.
    await stopTestServer(server)
    matchStore.get('demo').lastSeq = 0

    const restarted = await startTestServer()
    server = restarted.server
    wsBase = restarted.wsBase

    const client = await connectWs(`${wsBase}?matchId=demo&since=0`)
    const replayDone = await waitForMessage(client.messages, (m) => m.type === 'replay_complete')
    expect(replayDone.replayedCount).toBe(2)
    expect(replayDone.lastSeq).toBe(2)

    const next = await recordNextBall('demo', 'six')
    expect(next.ball.seq).toBe(3)

    await waitForMessage(client.messages, (m) => m.type === 'ball' && m.seq === 3)
    const seqs = client.messages.filter((m) => m.type === 'ball').map((m) => m.seq)
    expect(seqs).toEqual([1, 2, 3])

    await closeWs(client.ws)
  })

  it('rejects missing matchId or unknown match safely with code 1008', async () => {
    const { ws } = await connectWs(`${wsBase}?matchId=unknown-match&since=0`)
    const closeEvent = await new Promise((resolve) => {
      ws.once('close', (code, reason) => resolve({ code, reason: reason.toString() }))
    })
    expect(closeEvent.code).toBe(1008)
  })

  it('fans out a live ball to 50 connected clients in under 1 second', async () => {
    const clientCount = 50
    const clients = await Promise.all(
      Array.from({ length: clientCount }, () => connectWs(`${wsBase}?matchId=demo&since=0`))
    )

    await Promise.all(
      clients.map((c) => waitForMessage(c.messages, (m) => m.type === 'replay_complete'))
    )
    expect(getConnectedClientCount('demo')).toBe(clientCount)

    const startedAt = Date.now()
    await recordNextBall('demo', 'six')

    await Promise.all(
      clients.map((c) => waitForMessage(c.messages, (m) => m.type === 'ball' && m.seq === 1))
    )
    const elapsedMs = Date.now() - startedAt
    expect(elapsedMs).toBeLessThan(1000)

    await Promise.all(clients.map((c) => closeWs(c.ws)))
  })
})
