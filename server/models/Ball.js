import mongoose from 'mongoose'

const OUTCOME_TYPES = [
  'dot',
  'single',
  'two',
  'three',
  'four',
  'six',
  'wicket',
  'wide',
  'noball',
  'bye',
  'legbye',
]

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
      min: 1,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    ballInOver: {
      type: Number,
      required: true,
      min: 1,
      max: 6,
    },
    overLabel: {
      type: String,
      required: true,
    },
    striker: {
      type: String,
      required: true,
    },
    nonStriker: {
      type: String,
      required: true,
    },
    bowler: {
      type: String,
      required: true,
    },
    outcomeType: {
      type: String,
      enum: OUTCOME_TYPES,
      required: true,
    },
    runsBat: {
      type: Number,
      default: 0,
      min: 0,
    },
    runsExtra: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRuns: {
      type: Number,
      required: true,
      min: 0,
    },
    isLegal: {
      type: Boolean,
      required: true,
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      default: null,
    },
    dismissedBatter: {
      type: String,
      default: null,
    },
    commentary: {
      type: String,
      required: true,
    },
    aiCommentary: {
      type: String,
      default: null,
    },
    aiCommentarySource: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
)

// Guarantees unique, monotonically ordered deliveries per match.
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true })
ballSchema.index({ matchId: 1, innings: 1, over: 1 })

export const Ball = mongoose.model('Ball', ballSchema)
export { OUTCOME_TYPES }
