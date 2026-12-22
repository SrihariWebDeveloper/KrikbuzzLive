import mongoose from 'mongoose'

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      default: 'T20',
    },
    venue: {
      type: String,
      default: 'Krikbuzz Stadium',
    },
    oversLimit: {
      type: Number,
      default: 20,
      min: 1,
      max: 50,
    },
    teamA: {
      type: String,
      required: true,
      trim: true,
    },
    teamB: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'LIVE', 'COMPLETED'],
      default: 'LIVE',
    },
    currentInnings: {
      type: Number,
      enum: [1, 2],
      default: 1,
    },
    simulatorRunning: {
      type: Boolean,
      default: false,
    },
    lastSeq: {
      type: Number,
      default: 0,
      min: 0,
    },
    winner: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
)

export const Match = mongoose.model('Match', matchSchema)
