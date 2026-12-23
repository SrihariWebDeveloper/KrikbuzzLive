import { env } from '../config/env.js'
import { Ball } from '../models/Ball.js'
import { Innings } from '../models/Innings.js'
import { Match } from '../models/Match.js'
import { Prediction } from '../models/Prediction.js'
import { AppError } from '../utils/errors.js'
import { recordNextBall } from './matchService.js'

const DEMO_MATCH_ID = 'demo'

/**
 * Resets a completed demo match so the always-live simulator loops forever.
 * Clears previous cycle deliveries/predictions only for the completed demo match.
 */
export const resetCompletedDemoMatch = async (matchId = DEMO_MATCH_ID) => {
  if (matchId !== DEMO_MATCH_ID) return false

  await Promise.all([
    Ball.deleteMany({ matchId }),
    Prediction.deleteMany({ matchId }),
    Innings.updateOne(
      { matchId, inningsNumber: 1 },
      { $set: { status: 'LIVE', targetRuns: null } }
    ),
    Innings.updateOne(
      { matchId, inningsNumber: 2 },
      { $set: { status: 'UPCOMING', targetRuns: null } }
    ),
    Match.updateOne(
      { matchId },
      {
        $set: {
          status: 'LIVE',
          currentInnings: 1,
          lastSeq: 0,
          winner: null,
          simulatorRunning: true,
        },
      }
    ),
  ])

  return true
}

// Active setInterval handles keyed by matchId
const activeTimers = new Map()

export const isSimulatorRunning = (matchId) => activeTimers.has(matchId)

export const startSimulator = async (matchId, intervalMs = env.simulatorIntervalMs) => {
  const match = await Match.findOne({ matchId })
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  if (activeTimers.has(matchId)) {
    return {
      matchId,
      running: true,
      intervalMs,
      message: 'Simulator is already running.',
    }
  }

  if (match.status === 'COMPLETED') {
    throw new AppError('Cannot start simulator on a completed match.', 400)
  }

  const safeInterval = Math.max(500, Math.min(Number(intervalMs) || 3000, 3000))

  const timer = setInterval(async () => {
    try {
      const result = await recordNextBall(matchId)
      if (result.reason === 'match_completed') {
        if (matchId === DEMO_MATCH_ID) {
          await resetCompletedDemoMatch(matchId)
        } else {
          await stopSimulator(matchId)
        }
      }
    } catch (error) {
      console.error(`Simulator error for match '${matchId}':`, error.message)
    }
  }, safeInterval)

  // Allow Node test processes / graceful shutdowns to exit cleanly.
  if (typeof timer.unref === 'function') {
    timer.unref()
  }

  activeTimers.set(matchId, { timer, intervalMs: safeInterval })

  match.simulatorRunning = true
  await match.save()

  return {
    matchId,
    running: true,
    intervalMs: safeInterval,
    message: `Simulator started (${safeInterval}ms interval).`,
  }
}

export const stopSimulator = async (matchId) => {
  const entry = activeTimers.get(matchId)
  if (entry) {
    clearInterval(entry.timer)
    activeTimers.delete(matchId)
  }

  await Match.updateOne({ matchId }, { $set: { simulatorRunning: false } })

  return {
    matchId,
    running: false,
    message: 'Simulator stopped.',
  }
}

export const getSimulatorStatus = async (matchId) => {
  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  const entry = activeTimers.get(matchId)
  return {
    matchId,
    running: Boolean(entry),
    intervalMs: entry?.intervalMs || env.simulatorIntervalMs,
    status: match.status,
    lastSeq: match.lastSeq,
  }
}

export const stepSimulator = async (matchId, forcedOutcome = null) => {
  return recordNextBall(matchId, forcedOutcome)
}

export const stopAllSimulators = () => {
  for (const [, entry] of activeTimers.entries()) {
    clearInterval(entry.timer)
  }
  activeTimers.clear()
}
