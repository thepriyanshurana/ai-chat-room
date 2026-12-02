
import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    title: {
      type: String,
      default: "New Conversation",
      trim: true
    },

    summary: {
      type: String,
      default: ""
    },

    // Number of messages already included in summary
    summaryMessageCount: {
      type: Number,
      default: 0
    },

    lastModel: {
      type: String,
      default: "Groq"
    }
  },
  { timestamps: true }
);

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;
