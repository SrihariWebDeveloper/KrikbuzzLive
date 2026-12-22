import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { createApp } from '../app.js'
import { Ball } from '../models/Ball.js'
import { Innings } from '../models/Innings.js'
import { Match } from '../models/Match.js'
import { Player } from '../models/Player.js'
import { User } from '../models/User.js'
import { signAuthToken } from '../services/authService.js'
import {
  buildBallPayload,
  calculateRunRate,
  calculateScoreFromBalls,
  formatOvers,
  getActivePlayers,
} from '../services/cricketEngine.js'

process.env.JWT_SECRET = 'test-only-jwt-secret-key-for-vitest'

const app = createApp()

// In-memory mock store for Mongoose models so API tests run without needing live Atlas network.
let matchStore = new Map()
let ballStore = []
let userStore = new Map()

const makeQuery = (result) => ({
  sort: () => makeQuery(result),
  lean: async () => result,
  select: async () => result,
  then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
})

const makeMatchDoc = (data) => ({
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

describe('Day 2 — Cricket Engine', () => {
  it('formats overs accurately from legal ball count', () => {
    expect(formatOvers(0)).toBe('0.0')
    expect(formatOvers(1)).toBe('0.1')
    expect(formatOvers(5)).toBe('0.5')
    expect(formatOvers(6)).toBe('1.0')
    expect(formatOvers(7)).toBe('1.1')
    expect(formatOvers(120)).toBe('20.0')
  })

  it('calculates run rate correctly', () => {
    expect(calculateRunRate(0, 0)).toBe(0)
    expect(calculateRunRate(12, 6)).toBe(12)
    expect(calculateRunRate(9, 6)).toBe(9)
    expect(calculateRunRate(15, 12)).toBe(7.5)
  })

  it('handles every required delivery outcome correctly', () => {
    const outcomes = [
      { type: 'dot', runs: 0, legal: true, wicket: false },
      { type: 'single', runs: 1, legal: true, wicket: false },
      { type: 'two', runs: 2, legal: true, wicket: false },
      { type: 'three', runs: 3, legal: true, wicket: false },
      { type: 'four', runs: 4, legal: true, wicket: false },
      { type: 'six', runs: 6, legal: true, wicket: false },
      { type: 'wicket', runs: 0, legal: true, wicket: true },
      { type: 'wide', runs: 1, legal: false, wicket: false },
      { type: 'noball', runs: 1, legal: false, wicket: false },
      { type: 'bye', runs: 1, legal: true, wicket: false },
      { type: 'legbye', runs: 1, legal: true, wicket: false },
    ]

    outcomes.forEach((item, index) => {
      const ball = buildBallPayload({
        matchId: 'demo',
        seq: index + 1,
        innings: 1,
        legalBallsBefore: 0,
        outcomeType: item.type,
        striker: 'Rohit Sharma',
        nonStriker: 'Shubman Gill',
        bowler: 'Pat Cummins',
        randomFn: () => 0.1,
      })

      expect(ball.outcomeType).toBe(item.type)
      expect(ball.totalRuns).toBe(item.runs)
      expect(ball.isLegal).toBe(item.legal)
      expect(ball.isWicket).toBe(item.wicket)
      expect(ball.commentary.length).toBeGreaterThan(5)
    })
  })

  it('does not count wides or no-balls toward legal balls or over count', () => {
    const sequence = ['four', 'wide', 'noball', 'single', 'dot', 'six', 'wicket', 'two']
    let legalBalls = 0
    const balls = sequence.map((outcomeType, i) => {
      const b = buildBallPayload({
        matchId: 'demo',
        seq: i + 1,
        innings: 1,
        legalBallsBefore: legalBalls,
        outcomeType,
        striker: 'Rohit Sharma',
        nonStriker: 'Shubman Gill',
        bowler: 'Mitchell Starc',
        randomFn: () => 0.1,
      })
      if (b.isLegal) legalBalls += 1
      return b
    })

    const score = calculateScoreFromBalls(balls, {
      matchId: 'demo',
      teamA: 'India XI',
      teamB: 'Australia XI',
      oversLimit: 20,
      status: 'LIVE',
      currentInnings: 1,
    })

    // 4 + 1(wd) + 1(nb) + 1 + 0 + 6 + 0(W) + 2 = 15 runs
    expect(score.totalRuns).toBe(15)
    expect(score.extras).toBe(2)
    expect(score.wickets).toBe(1)
    // 8 recorded balls, 6 legal -> 1.0 overs
    expect(score.legalBalls).toBe(6)
    expect(score.overs).toBe('1.0')
    expect(score.runRate).toBe(15)
    expect(score.lastSeq).toBe(8)
  })

  it('rotates strike on odd runs, end of over, and brings in next batter on wicket', () => {
    const batting = ['A', 'B', 'C', 'D']
    const bowling = ['X', 'Y']

    const first = buildBallPayload({
      matchId: 'demo',
      seq: 1,
      innings: 1,
      legalBallsBefore: 0,
      outcomeType: 'single',
      striker: 'A',
      nonStriker: 'B',
      bowler: 'X',
    })
    let active = getActivePlayers([first], batting, bowling)
    expect(active.striker).toBe('B')
    expect(active.nonStriker).toBe('A')

    const wicket = buildBallPayload({
      matchId: 'demo',
      seq: 2,
      innings: 1,
      legalBallsBefore: 1,
      outcomeType: 'wicket',
      striker: 'B',
      nonStriker: 'A',
      bowler: 'X',
      randomFn: () => 0,
    })
    active = getActivePlayers([first, wicket], batting, bowling)
    expect(active.striker).toBe('C')
  })
})

describe('Day 2 — Matches, Balls & Admin Simulator API', () => {
  const fanToken = signAuthToken({ _id: { toString: () => 'fan-1' }, role: 'fan' })
  const adminToken = signAuthToken({ _id: { toString: () => 'admin-1' }, role: 'admin' })

  beforeEach(() => {
    vi.restoreAllMocks()
    matchStore = new Map([
      [
        'demo',
        {
          matchId: 'demo',
          title: 'India XI vs Australia XI',
          format: 'T20',
          venue: 'Krikbuzz Stadium',
          oversLimit: 2,
          teamA: 'India XI',
          teamB: 'Australia XI',
          status: 'LIVE',
          currentInnings: 1,
          simulatorRunning: false,
          lastSeq: 0,
          winner: null,
        },
      ],
    ])
    ballStore = []
    userStore = new Map([
      [
        'fan-1',
        {
          _id: { toString: () => 'fan-1' },
          name: 'Fan User',
          email: 'fan@test.com',
          role: 'fan',
          toSafeJSON: () => ({ id: 'fan-1', name: 'Fan User', email: 'fan@test.com', role: 'fan' }),
        },
      ],
      [
        'admin-1',
        {
          _id: { toString: () => 'admin-1' },
          name: 'Admin User',
          email: 'admin@test.com',
          role: 'admin',
          toSafeJSON: () => ({ id: 'admin-1', name: 'Admin User', email: 'admin@test.com', role: 'admin' }),
        },
      ],
    ])

    vi.spyOn(User, 'findById').mockImplementation(async (id) => userStore.get(String(id)) || null)
    vi.spyOn(Match, 'find').mockImplementation(() => makeQuery([...matchStore.values()]))
    vi.spyOn(Match, 'findOne').mockImplementation((query) => {
      const m = matchStore.get(query.matchId)
      return makeQuery(m ? makeMatchDoc(m) : null)
    })
    vi.spyOn(Match, 'updateOne').mockImplementation(async (query, update) => {
      const m = matchStore.get(query.matchId)
      if (m && update.$set) {
        Object.assign(m, update.$set)
      }
      return { modifiedCount: m ? 1 : 0 }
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
      const saved = { ...payload, createdAt: new Date() }
      ballStore.push(saved)
      return {
        ...saved,
        toObject: () => ({ ...saved }),
      }
    })
  })

  it('GET /api/matches returns demo match with derived scoreboard', async () => {
    const res = await request(app).get('/api/matches')
    expect(res.status).toBe(200)
    expect(res.body.matches).toHaveLength(1)
    expect(res.body.matches[0].matchId).toBe('demo')
    expect(res.body.matches[0].scoreboard.totalRuns).toBe(0)
  })

  it('POST /api/matches/demo/simulate rejects unauthenticated and fan users', async () => {
    const unauth = await request(app).post('/api/matches/demo/simulate').send({ action: 'step' })
    expect(unauth.status).toBe(401)

    const fan = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ action: 'step' })
    expect(fan.status).toBe(403)
  })

  it('records monotonic deliveries and supports ?since=<seq> recovery', async () => {
    const s1 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step', outcome: 'four' })
    expect(s1.status).toBe(200)
    expect(s1.body.ball.seq).toBe(1)

    const s2 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step', outcome: 'wide' })
    expect(s2.status).toBe(200)
    expect(s2.body.ball.seq).toBe(2)

    const s3 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step', outcome: 'six' })
    expect(s3.status).toBe(200)
    expect(s3.body.ball.seq).toBe(3)

    // Verify ?since=1 returns only balls 2 and 3 in ascending sequence
    const missed = await request(app).get('/api/matches/demo/balls?since=1')
    expect(missed.status).toBe(200)
    expect(missed.body.balls.map((b) => b.seq)).toEqual([2, 3])
    expect(missed.body.scoreboard.totalRuns).toBe(11)
    expect(missed.body.scoreboard.legalBalls).toBe(2)
    expect(missed.body.scoreboard.overs).toBe('0.2')

    // Simulate server restart: lastSeq reset in memory, ballStore preserved -> next seq MUST still be 4!
    matchStore.get('demo').lastSeq = 0
    const s4 = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step', outcome: 'single' })
    expect(s4.status).toBe(200)
    expect(s4.body.ball.seq).toBe(4)
  })

  it('GET /api/matches/unknown/balls returns 404', async () => {
    const res = await request(app).get('/api/matches/unknown/balls')
    expect(res.status).toBe(404)
  })
})
