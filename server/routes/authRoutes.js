import { Router } from 'express'
import {
  getAdminStatus,
  getCurrentUser,
  login,
  signup,
} from '../controllers/authController.js'
import { requireAdmin, requireAuth } from '../middlewares/auth.js'
import { validateLogin, validateSignup } from '../middlewares/validate.js'

const router = Router()

router.post('/signup', validateSignup, signup)
router.post('/login', validateLogin, login)
router.get('/me', requireAuth, getCurrentUser)
router.get('/admin-check', requireAuth, requireAdmin, getAdminStatus)

export default router
