import { getUserById, verifyAuthToken } from '../services/authService.js'
import { AppError } from '../utils/errors.js'

export const requireAuth = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization || ''
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Provide a Bearer token.', 401)
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      throw new AppError('Authentication token is missing.', 401)
    }

    const payload = verifyAuthToken(token)
    const user = await getUserById(payload.sub)

    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

export const requireAdmin = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401))
  }

  if (req.user.role !== 'admin') {
    return next(new AppError('Admin permission required.', 403))
  }

  next()
}
