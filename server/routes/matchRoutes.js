import { Router } from 'express'
import {
  getBalls,
  listMatches,
  simulateMatch,
} from '../controllers/matchController.js'
import { requireAdmin, requireAuth } from '../middlewares/auth.js'

const router = Router()

router.get('/', listMatches)
router.get('/:id/balls', getBalls)

// Admin-only simulator controls
router.post('/:id/simulate', requireAuth, requireAdmin, simulateMatch)

export default router
