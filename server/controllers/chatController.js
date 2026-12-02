
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import mongoose from "mongoose";

import {
  getCachedMessages,
  cacheMessages,
  clearCachedMessages
} from "../services/contextService.js";

import {
  askAI,
  summarizeConversation
} from "../services/aiService.js";

const MAX_MESSAGE_LENGTH = 4000;
const MAX_TITLE_LENGTH = 60;
const ALLOWED_PROVIDERS = ["groq", "nvidia", "gemini"];

function validateProvider(provider, defaultProvider = "groq") {
  if (!provider) return defaultProvider;

  if (typeof provider !== "string") return null;

  const normalizedProvider = provider.toLowerCase();

  return ALLOWED_PROVIDERS.includes(normalizedProvider)
    ? normalizedProvider
    : null;
}

function formatMessagesForAI(messages) {
  const formattedMessages = [];

  messages.forEach((message) => {
    if (message.role === "comparison") {
      const replies = (message.results || [])
        .filter((result) => result.success && result.reply)
        .map((result) => `${result.provider}: ${result.reply}`)
        .join("\n\n");

      if (replies) {
        formattedMessages.push({
          role: "assistant",
          content: "Previous model comparison responses:\n" + replies
        });
      }
    } else {
      formattedMessages.push({
        role: message.role,
        content: message.content
      });
    }
  });

  return formattedMessages;
}

// Create conversation
export const createConversation = async (req, res) => {
  try {
    const { title } = req.body;

    if (
      title !== undefined &&
      (typeof title !== "string" || title.trim().length > MAX_TITLE_LENGTH)
    ) {
      return res.status(400).json({
        success: false,
        message: "Title must be a string of maximum 60 characters"
      });
    }

    const conversation = await Conversation.create({
      user: req.user._id,
      title: title?.trim() || "New Conversation"
    });

    res.status(201).json({
      success: true,
      conversation
    });

  } catch (error) {
    console.log("Create Conversation Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not create conversation"
    });
  }
};

// Get conversations
export const getConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({
      user: req.user._id
    }).sort({ updatedAt: -1 });

    res.json({
      success: true,
      conversations
    });

  } catch (error) {
    console.log("Get Conversations Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not fetch conversations"
    });
  }
};

// Rename conversation
export const renameConversation = async (req, res) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Conversation title is required"
      });
    }

    if (title.trim().length > MAX_TITLE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: "Title cannot exceed 60 characters"
      });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      user: req.user._id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    conversation.title = title.trim();
    await conversation.save();

    res.json({
      success: true,
      conversation
    });

  } catch (error) {
    console.log("Rename Conversation Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not rename conversation"
    });
  }
};

// Get conversation messages
export const getMessages = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      user: req.user._id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    let messages = await getCachedMessages(id);

    if (!messages) {
      messages = await Message.find({
        conversation: id
      }).sort({ createdAt: 1 });

      await cacheMessages(id, messages);
    }

    res.json({
      success: true,
      conversation,
      messages
    });

  } catch (error) {
    console.log("Get Messages Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not fetch messages"
    });
  }
};

// Add normal chat message
export const addMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { content, provider } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty"
      });
    }

    const prompt = content.trim();

    if (prompt.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 4000 characters"
      });
    }

    const selectedProvider = validateProvider(provider);

    if (!selectedProvider) {
      return res.status(400).json({
        success: false,
        message: "Invalid AI provider"
      });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      user: req.user._id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    const previousMessages = await Message.find({
      conversation: id
    }).sort({ createdAt: 1 });

    let summaryMessageCount = conversation.summaryMessageCount || 0;

    const unsummarizedMessages = previousMessages.slice(
      summaryMessageCount
    );

    if (unsummarizedMessages.length >= 20) {
      const messagesToSummarize = unsummarizedMessages.slice(
        0,
        unsummarizedMessages.length - 10
      );

      try {
        console.log("Generating conversation summary...");

        const summaryInput = [];

        if (conversation.summary) {
          summaryInput.push({
            role: "user",
            content: "Previous conversation summary: " + conversation.summary
          });
        }

        summaryInput.push(
          ...formatMessagesForAI(messagesToSummarize)
        );

        const summaryResult = await summarizeConversation(
          summaryInput,
          selectedProvider
        );

        conversation.summary = summaryResult.summary;

        summaryMessageCount += messagesToSummarize.length;
        conversation.summaryMessageCount = summaryMessageCount;

        await conversation.save();

        console.log("Conversation summary saved successfully");

      } catch (summaryError) {
        console.log("Summary Generation Failed:", summaryError.message);
      }
    }

    const recentMessages = previousMessages.slice(
      conversation.summaryMessageCount || 0
    );

    const history = [];

    if (conversation.summary) {
      history.push({
        role: "system",
        content:
          "Here is the summary of the earlier conversation. Use it as context for the current conversation:\n" +
          conversation.summary
      });
    }

    history.push(
      ...formatMessagesForAI(recentMessages)
    );

    const userMessage = await Message.create({
      conversation: id,
      role: "user",
      content: prompt
    });

    if (conversation.title === "New Conversation") {
      conversation.title = prompt.slice(0, 40);
    }

    conversation.updatedAt = new Date();
    await conversation.save();

    const result = await askAI(
      prompt,
      selectedProvider,
      history
    );

    if (
      !result ||
      typeof result.reply !== "string" ||
      !result.reply.trim()
    ) {
      return res.status(502).json({
        success: false,
        message: "AI provider returned an empty response. Please try again."
      });
    }

    const assistantMessage = await Message.create({
      conversation: id,
      role: "assistant",
      content: result.reply.trim(),
      model: result.model || null
    });

    conversation.lastModel = result.provider;
    conversation.updatedAt = new Date();
    await conversation.save();

    const messages = await Message.find({
      conversation: id
    }).sort({ createdAt: 1 });

    await cacheMessages(id, messages);

    res.status(201).json({
      success: true,
      provider: result.provider,
      model: result.model,
      userMessage,
      assistantMessage
    });

  } catch (error) {
    console.log("Chat Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not generate AI response"
    });
  }
};

// Delete conversation
export const deleteConversation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID"
      });
    }

    const conversation = await Conversation.findOneAndDelete({
      _id: id,
      user: req.user._id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    await Message.deleteMany({
      conversation: id
    });

    await clearCachedMessages(id);

    res.json({
      success: true,
      message: "Conversation deleted successfully"
    });

  } catch (error) {
    console.log("Delete Conversation Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not delete conversation"
    });
  }
};
