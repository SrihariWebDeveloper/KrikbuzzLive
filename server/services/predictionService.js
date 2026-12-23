import { Ball } from '../models/Ball.js'
import { Match } from '../models/Match.js'
import { PREDICTION_BUCKETS, Prediction } from '../models/Prediction.js'
import { AppError } from '../utils/errors.js'
import { BALLS_PER_OVER, calculateScoreFromBalls } from './cricketEngine.js'

const BUCKET_INDEX = {
  '0-5': 0,
  '6-10': 1,
  '11+': 2,
}

export const getRunsBucket = (runs = 0) => {
  const safeRuns = Math.max(0, Number(runs) || 0)
  if (safeRuns <= 5) return '0-5'
  if (safeRuns <= 10) return '6-10'
  return '11+'
}

export const scorePredictionBucket = (predictedBucket, actualRuns) => {
  const actualBucket = getRunsBucket(actualRuns)
  const predictedIdx = BUCKET_INDEX[predictedBucket]
  const actualIdx = BUCKET_INDEX[actualBucket]

  if (predictedIdx === undefined || actualIdx === undefined) {
    return { actualBucket, points: 0 }
  }

  const diff = Math.abs(predictedIdx - actualIdx)
  if (diff === 0) return { actualBucket, points: 10 }
  if (diff === 1) return { actualBucket, points: 3 }
  return { actualBucket, points: 0 }
}

/**
 * Determines the current innings and next upcoming over eligible for prediction.
 * An over is locked as soon as its first delivery is stored.
 */
export const getPredictionWindow = (match, allBalls = []) => {
  const scoreboard = calculateScoreFromBalls(allBalls, match)
  const currentInnings = scoreboard.currentInnings
  const legalBallsInInnings = scoreboard.legalBalls
  const currentOver = Math.floor(legalBallsInInnings / BALLS_PER_OVER)
  const inningsBalls = allBalls.filter((b) => b.innings === currentInnings)
  const currentOverStarted = inningsBalls.some((b) => b.over === currentOver)

  // If the current over already has at least one delivery, it is locked;
  // fans can only predict the upcoming over (currentOver + 1).
  const upcomingOver = currentOverStarted ? currentOver + 1 : currentOver
  const oversLimit = match.oversLimit || 20
  const isOpen = match.status !== 'COMPLETED' && upcomingOver < oversLimit

  return {
    matchId: match.matchId,
    status: match.status,
    currentInnings,
    currentOver,
    currentOverStarted,
    upcomingOver,
    upcomingOverLabel: `Over ${upcomingOver + 1}`,
    oversLimit,
    isOpen,
  }
}

export const submitPrediction = async ({ matchId, user, bucket, targetOver = null, innings = null }) => {
  const normalizedBucket = String(bucket || '').trim()
  if (!PREDICTION_BUCKETS.includes(normalizedBucket)) {
    throw new AppError(
      `Invalid prediction bucket '${normalizedBucket}'. Allowed values: ${PREDICTION_BUCKETS.join(', ')}.`,
      400
    )
  }

  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  if (match.status === 'COMPLETED') {
    throw new AppError('Match is already completed. Predictions are closed.', 400)
  }

  const allBalls = await Ball.find({ matchId }).sort({ seq: 1 }).lean()
  const windowInfo = getPredictionWindow(match, allBalls)

  const resolvedInnings = innings !== null && innings !== undefined ? Number(innings) : windowInfo.currentInnings
  const resolvedOver = targetOver !== null && targetOver !== undefined ? Number(targetOver) : windowInfo.upcomingOver

  if (!Number.isInteger(resolvedOver) || resolvedOver < 0) {
    throw new AppError('targetOver must be a non-negative integer.', 400)
  }

  if (resolvedOver >= (match.oversLimit || 20)) {
    throw new AppError('Cannot predict beyond the match overs limit.', 400)
  }

  // Lock rule: reject predictions for an earlier innings or any over that has already started.
  if (resolvedInnings < windowInfo.currentInnings) {
    throw new AppError(`Innings ${resolvedInnings} is locked because it has already ended.`, 400)
  }

  const inningsBalls = allBalls.filter((b) => b.innings === resolvedInnings)
  const overAlreadyStarted = inningsBalls.some((b) => b.over === resolvedOver)

  if (
    overAlreadyStarted ||
    (resolvedInnings === windowInfo.currentInnings && resolvedOver < windowInfo.upcomingOver)
  ) {
    throw new AppError(`Over ${resolvedOver + 1} has already started and is locked for predictions.`, 400)
  }

  const existing = await Prediction.findOne({
    matchId,
    userId: user.id,
    innings: resolvedInnings,
    targetOver: resolvedOver,
  }).lean()

  if (existing) {
    throw new AppError(
      `You have already submitted a prediction for Innings ${resolvedInnings}, Over ${resolvedOver + 1}.`,
      409
    )
  }

  try {
    const saved = await Prediction.create({
      matchId,
      userId: user.id,
      userName: user.name || 'Fan',
      innings: resolvedInnings,
      targetOver: resolvedOver,
      bucket: normalizedBucket,
      status: 'pending',
    })

    return {
      prediction: saved.toObject ? saved.toObject() : saved,
      window: windowInfo,
    }
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        `You have already submitted a prediction for Innings ${resolvedInnings}, Over ${resolvedOver + 1}.`,
        409
      )
    }
    throw error
  }
}

/**
 * Scores all pending predictions for a completed over.
 * Safe to call multiple times (only touches `status: 'pending'`).
 */
export const scoreCompletedOverPredictions = async (matchId, innings, completedOver, overBalls = []) => {
  const pending = await Prediction.find({
    matchId,
    innings,
    targetOver: completedOver,
    status: 'pending',
  })

  if (!pending.length) {
    return { scoredCount: 0, actualRuns: 0, actualBucket: '0-5' }
  }

  const actualRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0)
  const actualBucket = getRunsBucket(actualRuns)
  const scoredAt = new Date()

  let scoredCount = 0
  for (const pred of pending) {
    const { points } = scorePredictionBucket(pred.bucket, actualRuns)
    pred.actualRuns = actualRuns
    pred.actualBucket = actualBucket
    pred.points = points
    pred.status = 'scored'
    pred.scoredAt = scoredAt
    await pred.save()
    scoredCount += 1
  }

  return { scoredCount, actualRuns, actualBucket }
}

export const getUserPredictions = async (matchId, userId) => {
  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  const [allBalls, predictions] = await Promise.all([
    Ball.find({ matchId }).sort({ seq: 1 }).lean(),
    Prediction.find({ matchId, userId }).sort({ innings: -1, targetOver: -1 }).lean(),
  ])

  return {
    matchId,
    window: getPredictionWindow(match, allBalls),
    predictions,
  }
}

export const getMatchLeaderboard = async (matchId) => {
  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  const predictions = await Prediction.find({ matchId }).lean()

  const byUser = new Map()
  for (const pred of predictions) {
    const key = String(pred.userId)
    if (!byUser.has(key)) {
      byUser.set(key, {
        userId: key,
        userName: pred.userName || 'Fan',
        totalPoints: 0,
        predictionsCount: 0,
        scoredCount: 0,
        exactHits: 0,
        adjacentHits: 0,
      })
    }
    const row = byUser.get(key)
    row.predictionsCount += 1
    if (pred.status === 'scored') {
      row.scoredCount += 1
      row.totalPoints += pred.points || 0
      if (pred.points === 10) row.exactHits += 1
      else if (pred.points === 3) row.adjacentHits += 1
    }
  }

  const leaderboard = [...byUser.values()]
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints
      if (b.exactHits !== a.exactHits) return b.exactHits - a.exactHits
      if (b.adjacentHits !== a.adjacentHits) return b.adjacentHits - a.adjacentHits
      return a.userName.localeCompare(b.userName)
    })
    .map((row, idx) => ({
      rank: idx + 1,
      ...row,
    }))

  return {
    matchId,
    scoringRules: { exact: 10, adjacent: 3, miss: 0 },
    totalPredictions: predictions.length,
    leaderboard,
  }
}
