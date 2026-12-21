import http from 'http'
import { createApp } from './app.js'
import { connectDB } from './config/db.js'
import { assertRequiredEnv, env } from './config/env.js'

const startServer = async () => {
  try {
    assertRequiredEnv()
    await connectDB(env.mongoUri)

    const app = createApp()
    const server = http.createServer(app)

    server.listen(env.port, () => {
      console.log(`Krikbuzz Live server running on http://localhost:${env.port}`)
    })
  } catch (error) {
    console.error('Failed to start server:', error.message)
    process.exit(1)
  }
}

startServer()
