
import { askAI } from "../services/aiService.js";
import { askGroq } from "../services/groqService.js";
import { askNvidia } from "../services/nvidiaService.js";
import { askGemini } from "../services/geminiService.js";

import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import mongoose from "mongoose";

import { cacheMessages } from "../services/contextService.js";

const MAX_MESSAGE_LENGTH = 4000;
const ALLOWED_PROVIDERS = ["groq", "nvidia", "gemini"];

function validateProvider(provider, defaultProvider = "nvidia") {
  if (!provider) return defaultProvider;

  if (typeof provider !== "string") return null;

  const normalizedProvider = provider.toLowerCase();

  return ALLOWED_PROVIDERS.includes(normalizedProvider)
    ? normalizedProvider
    : null;
}

// Test selected AI provider
export const testAI = async (req, res) => {
  try {
    const { message, provider } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message is required"
      });
    }

    if (message.trim().length > MAX_MESSAGE_LENGTH) {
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

    const result = await askAI(
      message.trim(),
      selectedProvider
    );

    res.json({
      success: true,
      provider: result.provider,
      model: result.model,
      reply: result.reply
    });

  } catch (error) {
    console.log("AI Error:", error.message);

    res.status(500).json({
      success: false,
      message: "All AI providers failed"
    });
  }
};

// Compare responses from all three AI providers
export const compareAI = async (req, res) => {
  try {
    const { message, conversationId } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message is required"
      });
    }

    const prompt = message.trim();

    if (prompt.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 4000 characters"
      });
    }

    if (!mongoose.isValidObjectId(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Valid conversation ID is required"
      });
    }

    const conversation = await Conversation.findOne({
      _id: conversationId,
      user: req.user._id
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    // Get previous conversation messages
    const previousMessages = await Message.find({
      conversation: conversationId
    }).sort({ createdAt: 1 });

    // Prepare previous context
    const history = [];

    if (conversation.summary) {
      history.push({
        role: "system",
        content:
          "Use this earlier conversation summary as context:\n" +
          conversation.summary
      });
    }

    const recentMessages = previousMessages.slice(
      conversation.summaryMessageCount || 0
    );

    recentMessages.forEach((item) => {
      if (item.role === "comparison") {
        const replies = (item.results || [])
          .filter((result) => result.success && result.reply)
          .map((result) => `${result.provider}: ${result.reply}`)
          .join("\n\n");

        if (replies) {
          history.push({
            role: "assistant",
            content: "Previous model comparison responses:\n" + replies
          });
        }
      } else {
        history.push({
          role: item.role,
          content: item.content
        });
      }
    });

    const aiMessages = [
      ...history,
      {
        role: "user",
        content: prompt
      }
    ];

    // Run all three providers independently
    const providers = [
      {
        name: "Groq",
        model: process.env.GROQ_MODEL,
        request: () => askGroq(aiMessages)
      },
      {
        name: "NVIDIA",
        model: process.env.NVIDIA_MODEL,
        request: () => askNvidia(aiMessages)
      },
      {
        name: "Gemini",
        model: "gemini-3.8-flash",
        request: () => askGemini(aiMessages)
      }
    ];

    const results = await Promise.all(
      providers.map(async (provider) => {
        try {
          const reply = await provider.request();

          if (typeof reply !== "string" || !reply.trim()) {
            throw new Error("Empty response");
          }

          return {
            provider: provider.name,
            model: provider.model,
            success: true,
            reply: reply.trim(),
            error: null
          };

        } catch (error) {
          console.log(
            `${provider.name} comparison failed:`,
            error.message
          );

          return {
            provider: provider.name,
            model: provider.model,
            success: false,
            reply: null,
            error: "This provider is currently unavailable"
          };
        }
      })
    );

    // Save user's comparison question
    await Message.create({
      conversation: conversationId,
      role: "user",
      content: prompt
    });

    // Save all three comparison results together
    await Message.create({
      conversation: conversationId,
      role: "comparison",
      content: "Model comparison results",
      results
    });

    // Set conversation title
    if (conversation.title === "New Conversation") {
      conversation.title = prompt.slice(0, 40);
    }

    conversation.updatedAt = new Date();
    await conversation.save();

    // Refresh Redis cache
    const updatedMessages = await Message.find({
      conversation: conversationId
    }).sort({ createdAt: 1 });

    await cacheMessages(conversationId, updatedMessages);

    res.json({
      success: true,
      results
    });

  } catch (error) {
    console.log("Comparison Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Comparison failed"
    });
  }
};
