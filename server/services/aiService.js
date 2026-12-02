
import { askNvidia } from "./nvidiaService.js";
import { askGroq } from "./groqService.js";
import { askGemini } from "./geminiService.js";

const PROVIDER_TIMEOUT = 20000;

function isRetryableError(error) {
  const message = error.message || "";
  const lowerMessage = message.toLowerCase();

  let status = error.status || error.statusCode;

  try {
    const parsed = JSON.parse(message);
    status = parsed.error?.code || status;
  } catch (parseError) {
    // Keep original status
  }

  // 401 added: invalid API key should trigger fallback
  const retryableStatuses = [
    401, 408, 429, 500, 502, 503, 504
  ];

  if (retryableStatuses.includes(Number(status))) {
    return true;
  }

  if (
    lowerMessage.includes("unauthorized") ||
    lowerMessage.includes("invalid api key") ||
    lowerMessage.includes("unavailable") ||
    lowerMessage.includes("resource_exhausted") ||
    lowerMessage.includes("high demand") ||
    lowerMessage.includes("timed out") ||
    lowerMessage.includes("empty response")
  ) {
    return true;
  }

  return false;
}

function callWithTimeout(promise, provider) {
  let timeoutId;

  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`${provider} request timed out`));
    }, PROVIDER_TIMEOUT);
  });

  return Promise.race([promise, timeoutPromise])
    .finally(() => clearTimeout(timeoutId));
}

// Get provider order
function getProviders(provider) {
  if (provider === "groq") {
    return ["groq", "nvidia", "gemini"];
  }

  if (provider === "gemini") {
    return ["gemini", "nvidia", "groq"];
  }

  return ["nvidia", "groq", "gemini"];
}

// Generate AI response
export async function askAI(message, provider, history = []) {
  const providers = getProviders(provider);

  const messages = [
    ...history,
    { role: "user", content: message }
  ];

  for (const currentProvider of providers) {
    try {
      let reply;
      let model;

      if (currentProvider === "nvidia") {
        reply = await callWithTimeout(
          askNvidia(messages),
          "NVIDIA"
        );
        model = process.env.NVIDIA_MODEL;
      }

      if (currentProvider === "groq") {
        reply = await callWithTimeout(
          askGroq(messages),
          "Groq"
        );
        model = process.env.GROQ_MODEL;
      }

      if (currentProvider === "gemini") {
        reply = await callWithTimeout(
          askGemini(messages),
          "Gemini"
        );
        model = "gemini-3.8-flash";
      }

      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error(`${currentProvider} returned an empty response`);
      }

      console.log(`${currentProvider} response successful`);

      return {
        reply,
        provider: currentProvider,
        model
      };

    } catch (error) {
      console.log(currentProvider, "failed:", error.message);
      console.log("Trying next AI provider...");
    }
  }

  throw new Error("All AI providers failed. Please try again.");
}

// Summarize old conversation messages
export async function summarizeConversation(messages, provider = "groq") {
  if (!messages || messages.length === 0) {
    return "";
  }

  const conversationText = messages.map((message) => {
    const role = message.role === "assistant" ? "Assistant" : "User";

    return `${role}: ${message.content}`;
  }).join("\n");

  const prompt = `
You are a conversation summarization assistant.

Create a concise summary of the conversation below.

Important instructions:
1. Preserve important facts shared by the user.
2. Preserve user preferences and goals.
3. Preserve important questions and decisions.
4. Preserve technical details and project progress.
5. Do not invent information.
6. Remove repeated or unimportant details.
7. Write the summary in clear, simple language.
8. Keep the summary useful for continuing this conversation later.

Conversation:

${conversationText}

Write only the summary.
`;

  const result = await askAI(prompt, provider);

  if (!result || !result.reply || !result.reply.trim()) {
    throw new Error("Could not generate conversation summary");
  }

  console.log("Conversation summary generated successfully");

  return {
    summary: result.reply.trim(),
    provider: result.provider,
    model: result.model
  };
}
