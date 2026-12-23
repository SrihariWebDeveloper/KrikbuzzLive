import http from 'http'
import { createApp } from './app.js'
import { connectDB } from './config/db.js'
import { assertRequiredEnv, env } from './config/env.js'
import { ensureDemoMatch, getDemoMatchId } from './services/matchService.js'
import { startSimulator, stopAllSimulators } from './services/simulatorService.js'
import { closeWebSocketServer, initWebSocketServer } from './sockets/matchSocket.js'

const startServer = async () => {
  try {
    assertRequiredEnv()
    await connectDB(env.mongoUri)

    // Ensure the persistent 'demo' match exists without erasing stored deliveries.
    const demoMatch = await ensureDemoMatch()

    const app = createApp()
    const server = http.createServer(app)
    initWebSocketServer(server)

    server.listen(env.port, () => {
      console.log(`Krikbuzz Live server running on http://localhost:${env.port}`)
      console.log(`WebSocket endpoint ready at ws://localhost:${env.port}/ws?matchId=demo&since=0`)
    })

    // Start the continuous simulator for 'demo' unless the match already completed.
    if (demoMatch.status !== 'COMPLETED') {
      await startSimulator(getDemoMatchId(), env.simulatorIntervalMs)
      console.log(
        `Demo match simulator running every ${Math.min(env.simulatorIntervalMs, 3000)}ms`
      )
    }

    const shutdown = async () => {
      stopAllSimulators()
      await closeWebSocketServer()
      server.close(() => process.exit(0))
    }

    process.on('SIGINT', shutdown)
    process.on('SIGTERM', shutdown)
  } catch (error) {
    console.error('Failed to start server:', error.message)
    process.exit(1)
  }
}

startServer()
