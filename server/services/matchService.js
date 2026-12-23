import { Ball, OUTCOME_TYPES } from '../models/Ball.js'
import { Innings } from '../models/Innings.js'
import { Match } from '../models/Match.js'
import { Player } from '../models/Player.js'
import { broadcastBall, broadcastMatchEvent } from '../sockets/matchSocket.js'
import { AppError } from '../utils/errors.js'
import { generateBallCommentary } from './aiService.js'
import { scoreCompletedOverPredictions } from './predictionService.js'
import {
  BALLS_PER_OVER,
  MAX_WICKETS,
  buildBallPayload,
  calculateInningsStats,
  calculateScoreFromBalls,
  generateDeliveryOutcome,
  getActivePlayers,
} from './cricketEngine.js'

const DEMO_MATCH_ID = 'demo'

const DEMO_SQUADS = {
  teamA: 'India XI',
  teamB: 'Australia XI',
  playersA: [
    { name: 'Rohit Sharma', shortName: 'R. Sharma', role: 'batter' },
    { name: 'Shubman Gill', shortName: 'S. Gill', role: 'batter' },
    { name: 'Virat Kohli', shortName: 'V. Kohli', role: 'batter' },
    { name: 'Suryakumar Yadav', shortName: 'S. Yadav', role: 'batter' },
    { name: 'KL Rahul', shortName: 'KL Rahul', role: 'wicketkeeper' },
    { name: 'Hardik Pandya', shortName: 'H. Pandya', role: 'all-rounder' },
    { name: 'Ravindra Jadeja', shortName: 'R. Jadeja', role: 'all-rounder' },
    { name: 'Kuldeep Yadav', shortName: 'K. Yadav', role: 'bowler' },
    { name: 'Jasprit Bumrah', shortName: 'J. Bumrah', role: 'bowler' },
    { name: 'Mohammed Siraj', shortName: 'M. Siraj', role: 'bowler' },
    { name: 'Arshdeep Singh', shortName: 'A. Singh', role: 'bowler' },
  ],
  playersB: [
    { name: 'Travis Head', shortName: 'T. Head', role: 'batter' },
    { name: 'Mitchell Marsh', shortName: 'M. Marsh', role: 'all-rounder' },
    { name: 'Steve Smith', shortName: 'S. Smith', role: 'batter' },
    { name: 'Glenn Maxwell', shortName: 'G. Maxwell', role: 'all-rounder' },
    { name: 'Marcus Stoinis', shortName: 'M. Stoinis', role: 'all-rounder' },
    { name: 'Josh Inglis', shortName: 'J. Inglis', role: 'wicketkeeper' },
    { name: 'Tim David', shortName: 'T. David', role: 'batter' },
    { name: 'Pat Cummins', shortName: 'P. Cummins', role: 'bowler' },
    { name: 'Mitchell Starc', shortName: 'M. Starc', role: 'bowler' },
    { name: 'Adam Zampa', shortName: 'A. Zampa', role: 'bowler' },
    { name: 'Josh Hazlewood', shortName: 'J. Hazlewood', role: 'bowler' },
  ],
}

// Per-match lock prevents concurrent interval ticks / admin requests from racing on `seq`.
const inFlightMatches = new Set()

export const ensureDemoMatch = async () => {
  let match = await Match.findOne({ matchId: DEMO_MATCH_ID })

  if (!match) {
    match = await Match.create({
      matchId: DEMO_MATCH_ID,
      title: `${DEMO_SQUADS.teamA} vs ${DEMO_SQUADS.teamB}`,
      format: 'T20',
      venue: 'Krikbuzz Stadium',
      oversLimit: 20,
      teamA: DEMO_SQUADS.teamA,
      teamB: DEMO_SQUADS.teamB,
      status: 'LIVE',
      currentInnings: 1,
      simulatorRunning: true,
      lastSeq: 0,
    })
  }

  // Ensure innings records exist without overwriting stored match history.
  const inningsDocs = [
    {
      matchId: DEMO_MATCH_ID,
      inningsNumber: 1,
      battingTeam: DEMO_SQUADS.teamA,
      bowlingTeam: DEMO_SQUADS.teamB,
      status: match.currentInnings === 1 ? 'LIVE' : 'COMPLETED',
    },
    {
      matchId: DEMO_MATCH_ID,
      inningsNumber: 2,
      battingTeam: DEMO_SQUADS.teamB,
      bowlingTeam: DEMO_SQUADS.teamA,
      status: match.currentInnings === 2 ? match.status : 'UPCOMING',
    },
  ]

  for (const doc of inningsDocs) {
    await Innings.updateOne(
      { matchId: doc.matchId, inningsNumber: doc.inningsNumber },
      { $setOnInsert: doc },
      { upsert: true }
    )
  }

  // Seed players idempotently.
  const playerCount = await Player.countDocuments({ matchId: DEMO_MATCH_ID })
  if (playerCount === 0) {
    const ops = [
      ...DEMO_SQUADS.playersA.map((p, idx) => ({
        matchId: DEMO_MATCH_ID,
        team: DEMO_SQUADS.teamA,
        battingOrder: idx + 1,
        ...p,
      })),
      ...DEMO_SQUADS.playersB.map((p, idx) => ({
        matchId: DEMO_MATCH_ID,
        team: DEMO_SQUADS.teamB,
        battingOrder: idx + 1,
        ...p,
      })),
    ]
    await Player.insertMany(ops, { ordered: false })
  }

  return match
}

export const getMatchesSummary = async () => {
  const matches = await Match.find().sort({ createdAt: 1 }).lean()
  const results = []

  for (const match of matches) {
    const balls = await Ball.find({ matchId: match.matchId }).sort({ seq: 1 }).lean()
    const scoreboard = calculateScoreFromBalls(balls, match)
    results.push({
      matchId: match.matchId,
      title: match.title,
      format: match.format,
      venue: match.venue,
      teamA: match.teamA,
      teamB: match.teamB,
      oversLimit: match.oversLimit,
      status: match.status,
      currentInnings: scoreboard.currentInnings,
      simulatorRunning: Boolean(match.simulatorRunning),
      lastSeq: scoreboard.lastSeq,
      winner: match.winner || null,
      scoreboard,
    })
  }

  return results
}

export const getMatchBalls = async (matchId, sinceSeq = 0) => {
  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  const normalizedSince = Number.isFinite(sinceSeq) && sinceSeq >= 0 ? Math.floor(sinceSeq) : 0

  const [allBalls, newBalls] = await Promise.all([
    Ball.find({ matchId }).sort({ seq: 1 }).lean(),
    Ball.find({ matchId, seq: { $gt: normalizedSince } }).sort({ seq: 1 }).lean(),
  ])

  const scoreboard = calculateScoreFromBalls(allBalls, match)

  return {
    matchId: match.matchId,
    title: match.title,
    venue: match.venue,
    format: match.format,
    teamA: match.teamA,
    teamB: match.teamB,
    status: match.status,
    simulatorRunning: Boolean(match.simulatorRunning),
    since: normalizedSince,
    latestSeq: scoreboard.lastSeq,
    count: newBalls.length,
    balls: newBalls,
    scoreboard,
  }
}

export const recordNextBall = async (matchId, forcedOutcome = null) => {
  if (inFlightMatches.has(matchId)) {
    return { skipped: true, reason: 'delivery_in_progress' }
  }

  inFlightMatches.add(matchId)

  try {
    const match = await Match.findOne({ matchId })
    if (!match) {
      throw new AppError(`Match '${matchId}' not found.`, 404)
    }

    if (forcedOutcome && !OUTCOME_TYPES.includes(forcedOutcome)) {
      throw new AppError(
        `Invalid outcome '${forcedOutcome}'. Allowed: ${OUTCOME_TYPES.join(', ')}`,
        400
      )
    }

    if (match.status === 'COMPLETED') {
      return { skipped: true, reason: 'match_completed', match }
    }

    const allBalls = await Ball.find({ matchId }).sort({ seq: 1 }).lean()
    const highestBallSeq = allBalls.length > 0 ? allBalls[allBalls.length - 1].seq : 0
    const nextSeq = Math.max(highestBallSeq, match.lastSeq || 0) + 1

    const inningsNumber = match.currentInnings
    const inningsBalls = allBalls.filter((b) => b.innings === inningsNumber)

    const battingTeam = inningsNumber === 1 ? match.teamA : match.teamB
    const bowlingTeam = inningsNumber === 1 ? match.teamB : match.teamA

    const players = await Player.find({ matchId }).sort({ battingOrder: 1 }).lean()
    const battingSquad = players.filter((p) => p.team === battingTeam).map((p) => p.name)
    const bowlingSquad = players.filter((p) => p.team === bowlingTeam).map((p) => p.name)

    const active = getActivePlayers(inningsBalls, battingSquad, bowlingSquad)
    const outcomeType = forcedOutcome || generateDeliveryOutcome()

    const payload = buildBallPayload({
      matchId,
      seq: nextSeq,
      innings: inningsNumber,
      legalBallsBefore: active.legalBalls,
      outcomeType,
      striker: active.striker,
      nonStriker: active.nonStriker,
      bowler: active.bowler,
    })

    const savedBall = await Ball.create(payload)
    match.lastSeq = savedBall.seq
    match.status = 'LIVE'

    // Check innings / match completion purely from delivery data.
    const updatedBalls = [...allBalls, savedBall.toObject()]
    const currentStats = calculateInningsStats(
      updatedBalls.filter((b) => b.innings === inningsNumber),
      inningsNumber,
      battingTeam,
      bowlingTeam
    )
    const maxLegalBalls = match.oversLimit * BALLS_PER_OVER
    const inningsOver = currentStats.wickets >= MAX_WICKETS || currentStats.legalBalls >= maxLegalBalls

    if (inningsNumber === 1 && inningsOver) {
      match.currentInnings = 2
      await Innings.updateOne(
        { matchId, inningsNumber: 1 },
        { $set: { status: 'COMPLETED' } }
      )
      await Innings.updateOne(
        { matchId, inningsNumber: 2 },
        { $set: { status: 'LIVE', targetRuns: currentStats.totalRuns + 1 } }
      )
    } else if (inningsNumber === 2) {
      const innings1Stats = calculateInningsStats(
        updatedBalls.filter((b) => b.innings === 1),
        1,
        match.teamA,
        match.teamB
      )
      const target = innings1Stats.totalRuns + 1
      const chaseWon = currentStats.totalRuns >= target

      if (chaseWon || inningsOver) {
        match.status = 'COMPLETED'
        match.simulatorRunning = false
        if (chaseWon) {
          match.winner = match.teamB
        } else if (currentStats.totalRuns === innings1Stats.totalRuns) {
          match.winner = 'Tie'
        } else {
          match.winner = match.teamA
        }
        await Innings.updateOne(
          { matchId, inningsNumber: 2 },
          { $set: { status: 'COMPLETED', targetRuns: target } }
        )
      }
    }

    await match.save()

    const ballObject = savedBall.toObject()
    // Store-before-broadcast guarantee: only emit after DB persistence completes.
    // Broadcast is non-blocking so the simulator never waits on clients or AI.
    broadcastBall(matchId, ballObject)

    // Score predictions when an over completes (non-blocking).
    if (ballObject.isLegal) {
      const completedOver = ballObject.over
      const overBalls = updatedBalls.filter(
        (b) => b.innings === inningsNumber && b.over === completedOver
      )
      const overLegalCount = overBalls.filter((b) => b.isLegal).length
      if (overLegalCount === BALLS_PER_OVER) {
        scoreCompletedOverPredictions(matchId, inningsNumber, completedOver, overBalls)
          .then((scored) => {
            if (scored.scoredCount > 0) {
              broadcastMatchEvent(matchId, {
                type: 'leaderboard_update',
                matchId,
                innings: inningsNumber,
                over: completedOver,
                scoredCount: scored.scoredCount,
              })
            }
          })
          .catch((err) => {
            console.error(`Failed to score predictions for ${matchId} over ${completedOver}:`, err.message)
          })
      }
    }

    // Generate AI commentary asynchronously so it never blocks ball storage or WS broadcast.
    generateBallCommentary(ballObject)
      .then(async (commentaryResult) => {
        if (!commentaryResult?.text) return
        if (typeof Ball.updateOne === 'function') {
          await Ball.updateOne(
            { matchId, seq: ballObject.seq },
            {
              $set: {
                aiCommentary: commentaryResult.text,
                aiCommentarySource: commentaryResult.source,
              },
            }
          )
        }
        broadcastMatchEvent(matchId, {
          type: 'commentary',
          matchId,
          seq: ballObject.seq,
          commentary: commentaryResult.text,
          source: commentaryResult.source,
        })
      })
      .catch((err) => {
        console.warn(`Async AI commentary skipped for ${matchId} #${ballObject.seq}:`, err.message)
      })

    return {
      skipped: false,
      ball: ballObject,
      scoreboard: calculateScoreFromBalls(updatedBalls, match),
    }
  } finally {
    inFlightMatches.delete(matchId)
  }
}

export const getDemoMatchId = () => DEMO_MATCH_ID
