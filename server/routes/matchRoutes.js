import { Router } from 'express'
import {
  askMatch,
  createPrediction,
  getChat,
  getLeaderboard,
  getPredictions,
  sendChat,
} from '../controllers/fanController.js'
import {
  getBalls,
  listMatches,
  simulateMatch,
} from '../controllers/matchController.js'
import { requireAdmin, requireAuth } from '../middlewares/auth.js'

const router = Router()

router.get('/', listMatches)
router.get('/:id/balls', getBalls)
router.get('/:id/leaderboard', getLeaderboard)
router.get('/:id/chat', getChat)

// Authenticated fan routes
router.get('/:id/predictions', requireAuth, getPredictions)
router.post('/:id/predictions', requireAuth, createPrediction)
router.post('/:id/chat', requireAuth, sendChat)
router.post('/:id/ask', requireAuth, askMatch)

// Admin-only simulator controls
router.post('/:id/simulate', requireAuth, requireAdmin, simulateMatch)

export default router
