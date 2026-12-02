
import mongoose from "mongoose";

const comparisonResultSchema = new mongoose.Schema(
  {
    provider: String,
    model: String,
    success: Boolean,
    reply: {
      type: String,
      default: null
    },
    error: {
      type: String,
      default: null
    }
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true
    },

    role: {
      type: String,
      enum: ["user", "assistant", "system", "comparison"],
      required: true
    },

    content: {
      type: String,
      required: true
    },

    model: {
      type: String,
      default: null
    },

    tokens: {
      type: Number,
      default: 0
    },

    // Stores all three comparison responses
    results: {
      type: [comparisonResultSchema],
      default: undefined
    }
  },
  { timestamps: true }
);

const Message = mongoose.model("Message", messageSchema);

export default Message;
