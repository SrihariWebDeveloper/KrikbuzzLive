import mongoose from 'mongoose'

export const connectDB = async (mongoUri) => {
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.')
  }

  const connection = await mongoose.connect(mongoUri)
  console.log(`MongoDB connected: ${connection.connection.host}`)
  return connection
}

export const disconnectDB = async () => {
  await mongoose.disconnect()
}
