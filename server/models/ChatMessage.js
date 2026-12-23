import mongoose from 'mongoose'

const chatMessageSchema = new mongoose.Schema(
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
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    userRole: {
      type: String,
      enum: ['fan', 'admin'],
      default: 'fan',
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    moderated: {
      type: Boolean,
      default: true,
    },
    moderationSource: {
      type: String,
      default: 'rule',
    },
  },
  { timestamps: true }
)

chatMessageSchema.index({ matchId: 1, createdAt: 1 })

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema)
