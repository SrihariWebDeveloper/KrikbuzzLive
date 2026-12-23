import mongoose from 'mongoose'

const PREDICTION_BUCKETS = ['0-5', '6-10', '11+']

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    targetOver: {
      type: Number,
      required: true,
      min: 0,
    },
    bucket: {
      type: String,
      enum: PREDICTION_BUCKETS,
      required: true,
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    actualBucket: {
      type: String,
      enum: [...PREDICTION_BUCKETS, null],
      default: null,
    },
    points: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'scored'],
      default: 'pending',
    },
    scoredAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
)

// Enforces strictly one prediction per fan per over per innings.
predictionSchema.index({ matchId: 1, userId: 1, innings: 1, targetOver: 1 }, { unique: true })
predictionSchema.index({ matchId: 1, innings: 1, targetOver: 1, status: 1 })

export const Prediction = mongoose.model('Prediction', predictionSchema)
export { PREDICTION_BUCKETS }
