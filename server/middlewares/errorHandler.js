import { env } from '../config/env.js'
import { AppError } from '../utils/errors.js'

export const notFoundHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404))
}

export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500
  let message = err.message || 'Internal server error.'
  let details = err.details || null

  // Handle Mongoose duplicate key error (e.g. unique email index)
  if (err.code === 11000) {
    statusCode = 409
    const field = Object.keys(err.keyPattern || {})[0] || 'field'
    message = `An account with this ${field} already exists.`
    details = null
  }

  // Handle Mongoose schema validation errors
  if (err.name === 'ValidationError') {
    statusCode = 400
    message = 'Validation failed.'
    details = Object.values(err.errors).map((item) => item.message)
  }

  const response = {
    error: message,
    ...(details ? { details } : {}),
  }

  if (env.nodeEnv !== 'production' && statusCode >= 500) {
    response.stack = err.stack
  }

  res.status(statusCode).json(response)
}
