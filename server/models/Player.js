import mongoose from 'mongoose'

const playerSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
    },
    team: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: ['batter', 'bowler', 'all-rounder', 'wicketkeeper'],
      default: 'batter',
    },
    battingOrder: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
)

playerSchema.index({ matchId: 1, team: 1, name: 1 }, { unique: true })

export const Player = mongoose.model('Player', playerSchema)
