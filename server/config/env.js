import dotenv from 'dotenv'

dotenv.config()

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  simulatorIntervalMs: Number(process.env.SIMULATOR_INTERVAL_MS) || 3000,
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
  aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
}

export const assertRequiredEnv = () => {
  const missing = []
  if (!env.mongoUri) missing.push('MONGODB_URI')
  if (!env.jwtSecret) missing.push('JWT_SECRET')

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Copy server/.env.example to server/.env and fill in values.`
    )
  }
}
