import { AppError } from '../utils/errors.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const validateSignup = (req, _res, next) => {
  const { name, email, password } = req.body || {}
  const errors = []

  if (typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Name must be at least 2 characters long.')
  }

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    errors.push('Please provide a valid email address.')
  }

  if (typeof password !== 'string' || password.length < 6) {
    errors.push('Password must be at least 6 characters long.')
  }

  if (errors.length > 0) {
    return next(new AppError('Validation failed.', 400, errors))
  }

  next()
}

export const validateLogin = (req, _res, next) => {
  const { email, password } = req.body || {}
  const errors = []

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    errors.push('Please provide a valid email address.')
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required.')
  }

  if (errors.length > 0) {
    return next(new AppError('Validation failed.', 400, errors))
  }

  next()
}
