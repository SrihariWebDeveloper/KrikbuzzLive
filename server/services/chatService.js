import { ChatMessage } from '../models/ChatMessage.js'
import { Match } from '../models/Match.js'
import { broadcastMatchEvent } from '../sockets/matchSocket.js'
import { AppError } from '../utils/errors.js'
import { moderateChatMessage } from './aiService.js'

const RATE_LIMIT_MAX_MESSAGES = 5
const RATE_LIMIT_WINDOW_MS = 10_000

// Map<userId, number[]> timestamps of recent accepted chat attempts.
const userMessageTimestamps = new Map()

export const resetChatRateLimits = () => {
  userMessageTimestamps.clear()
}

export const checkAndRecordChatRateLimit = (userId, now = Date.now()) => {
  const key = String(userId)
  const cutoff = now - RATE_LIMIT_WINDOW_MS
  const recent = (userMessageTimestamps.get(key) || []).filter((ts) => ts > cutoff)

  if (recent.length >= RATE_LIMIT_MAX_MESSAGES) {
    const oldest = recent[0]
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000))
    userMessageTimestamps.set(key, recent)
    return { allowed: false, retryAfterSec }
  }

  recent.push(now)
  userMessageTimestamps.set(key, recent)
  return { allowed: true, retryAfterSec: 0 }
}

export const getMatchChatMessages = async (matchId, limit = 50) => {
  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100))
  const messages = await ChatMessage.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean()

  return {
    matchId,
    messages: [...messages].reverse(),
  }
}

export const postChatMessage = async ({ matchId, user, message }) => {
  const trimmed = String(message || '').trim()
  if (!trimmed) {
    throw new AppError('Chat message cannot be empty.', 400)
  }

  if (trimmed.length > 300) {
    throw new AppError('Chat message must be 300 characters or fewer.', 400)
  }

  const match = await Match.findOne({ matchId }).lean()
  if (!match) {
    throw new AppError(`Match '${matchId}' not found.`, 404)
  }

  const rate = checkAndRecordChatRateLimit(user.id)
  if (!rate.allowed) {
    throw new AppError(
      `Rate limit exceeded (max 5 messages per 10 seconds). Please wait ${rate.retryAfterSec}s.`,
      429
    )
  }

  const moderation = await moderateChatMessage(trimmed)
  if (!moderation.allowed) {
    throw new AppError(
      moderation.reason || 'Message rejected because it violates community guidelines.',
      422
    )
  }

  const saved = await ChatMessage.create({
    matchId,
    userId: user.id,
    userName: user.name || 'Fan',
    userRole: user.role || 'fan',
    message: trimmed,
    moderated: true,
    moderationSource: moderation.source,
  })

  const chatObject = saved.toObject ? saved.toObject() : saved

  broadcastMatchEvent(matchId, {
    type: 'chat',
    matchId,
    message: chatObject,
  })

  return chatObject
}
