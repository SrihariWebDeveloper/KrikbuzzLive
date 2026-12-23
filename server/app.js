import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js'
import authRoutes from './routes/authRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import matchRoutes from './routes/matchRoutes.js'

const getAllowedOrigins = () => {
  return (env.clientUrl || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

export const createApp = () => {
  const app = express()
  const allowedOrigins = getAllowedOrigins()

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl requests with no Origin header.
        if (!origin) return callback(null, true)
        const normalized = origin.replace(/\/+$/, '')
        if (allowedOrigins.includes(normalized)) return callback(null, true)
        return callback(new Error(`CORS blocked for origin: ${origin}`))
      },
      credentials: true,
    })
  )
  app.use(express.json())

  app.use('/api', healthRoutes)
  app.use('/api/auth', authRoutes)
  app.use('/api/matches', matchRoutes)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
