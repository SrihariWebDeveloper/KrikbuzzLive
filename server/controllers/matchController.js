import {
  getMatchBalls,
  getMatchesSummary,
} from '../services/matchService.js'
import {
  getSimulatorStatus,
  startSimulator,
  stepSimulator,
  stopSimulator,
} from '../services/simulatorService.js'
import { AppError } from '../utils/errors.js'

export const listMatches = async (_req, res, next) => {
  try {
    const matches = await getMatchesSummary()
    res.status(200).json({ matches })
  } catch (error) {
    next(error)
  }
}

export const getBalls = async (req, res, next) => {
  try {
    const { id } = req.params
    const rawSince = req.query.since
    const since = rawSince === undefined ? 0 : Number(rawSince)

    if (rawSince !== undefined && (!Number.isFinite(since) || since < 0)) {
      throw new AppError('Query parameter "since" must be a non-negative number.', 400)
    }

    const data = await getMatchBalls(id, since)
    res.status(200).json(data)
  } catch (error) {
    next(error)
  }
}

export const simulateMatch = async (req, res, next) => {
  try {
    const { id } = req.params
    const action = (req.body?.action || 'step').toLowerCase()
    const outcome = req.body?.outcome || null

    if (action === 'start') {
      const result = await startSimulator(id, req.body?.intervalMs)
      return res.status(200).json(result)
    }

    if (action === 'stop') {
      const result = await stopSimulator(id)
      return res.status(200).json(result)
    }

    if (action === 'status') {
      const result = await getSimulatorStatus(id)
      return res.status(200).json(result)
    }

    if (action === 'step') {
      const result = await stepSimulator(id, outcome)
      return res.status(200).json(result)
    }

    throw new AppError(
      `Invalid simulator action '${action}'. Allowed: start, stop, step, status.`,
      400
    )
  } catch (error) {
    next(error)
  }
}
