import { Ball } from '../models/Ball.js'
import { Match } from '../models/Match.js'
import { askMatchAssistant } from '../services/aiService.js'
import { getMatchChatMessages, postChatMessage } from '../services/chatService.js'
import {
  getMatchLeaderboard,
  getUserPredictions,
  submitPrediction,
} from '../services/predictionService.js'
import { AppError } from '../utils/errors.js'

export const getPredictions = async (req, res, next) => {
  try {
    const data = await getUserPredictions(req.params.id, req.user.id)
    res.status(200).json(data)
  } catch (error) {
    next(error)
  }
}

export const createPrediction = async (req, res, next) => {
  try {
    const { bucket, targetOver, innings } = req.body || {}
    const result = await submitPrediction({
      matchId: req.params.id,
      user: req.user,
      bucket,
      targetOver,
      innings,
    })
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export const getLeaderboard = async (req, res, next) => {
  try {
    const data = await getMatchLeaderboard(req.params.id)
    res.status(200).json(data)
  } catch (error) {
    next(error)
  }
}

export const getChat = async (req, res, next) => {
  try {
    const data = await getMatchChatMessages(req.params.id, req.query.limit)
    res.status(200).json(data)
  } catch (error) {
    next(error)
  }
}

export const sendChat = async (req, res, next) => {
  try {
    const chatMessage = await postChatMessage({
      matchId: req.params.id,
      user: req.user,
      message: req.body?.message,
    })
    res.status(201).json({ message: chatMessage })
  } catch (error) {
    next(error)
  }
}

export const askMatch = async (req, res, next) => {
  try {
    const question = String(req.body?.question || '').trim()
    if (!question) {
      throw new AppError('Field "question" is required.', 400)
    }

    const match = await Match.findOne({ matchId: req.params.id }).lean()
    if (!match) {
      throw new AppError(`Match '${req.params.id}' not found.`, 404)
    }

    const balls = await Ball.find({ matchId: req.params.id }).sort({ seq: 1 }).lean()
    const result = await askMatchAssistant({ match, balls, question })

    res.status(200).json({
      answer: result.answer,
      source: result.source,
    })
  } catch (error) {
    next(error)
  }
}
