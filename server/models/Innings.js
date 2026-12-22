import mongoose from 'mongoose'

const inningsSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    inningsNumber: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    battingTeam: {
      type: String,
      required: true,
      trim: true,
    },
    bowlingTeam: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'LIVE', 'COMPLETED'],
      default: 'UPCOMING',
    },
    targetRuns: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
)

inningsSchema.index({ matchId: 1, inningsNumber: 1 }, { unique: true })

export const Innings = mongoose.model('Innings', inningsSchema)
