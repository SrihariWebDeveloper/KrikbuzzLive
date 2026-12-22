import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js'
import authRoutes from './routes/authRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import matchRoutes from './routes/matchRoutes.js'

export const createApp = () => {
  const app = express()

  app.use(
    cors({
      origin: env.clientUrl,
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
