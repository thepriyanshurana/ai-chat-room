
import { askNvidia } from "./nvidiaService.js";
import { askGroq } from "./groqService.js";
import { askGemini } from "./geminiService.js";

const PROVIDER_TIMEOUT = 22000;

function getProviders(provider) {
  if (provider === "groq") {
    return ["groq", "nvidia", "gemini"];
  }

  if (provider === "gemini") {
    return ["gemini", "nvidia", "groq"];
  }

  return ["nvidia", "groq", "gemini"];
}

function getProviderModel(provider) {
  if (provider === "nvidia") {
    return process.env.NVIDIA_MODEL;
  }

  if (provider === "groq") {
    return process.env.GROQ_MODEL;
  }

  return "gemini-3.8-flash";
}

function getErrorStatus(error) {
  return Number(error.status || error.statusCode || 0);
}

function getErrorType(error) {
  const status = getErrorStatus(error);
  const message = (error.message || "").toLowerCase();

  if (status === 401 || status === 403) {
    return "AUTHENTICATION_ERROR";
  }

  if (status === 429) {
    return "RATE_LIMIT";
  }

  if (status === 400 || status === 404 || status === 422) {
    return "REQUEST_OR_MODEL_ERROR";
  }

  if (status >= 500) {
    return "PROVIDER_SERVER_ERROR";
  }

  if (
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("abort")
  ) {
    return "TIMEOUT";
  }

  if (
    message.includes("fetch failed") ||
    message.includes("network") ||
    message.includes("connection")
  ) {
    return "NETWORK_ERROR";
  }

  if (message.includes("empty response")) {
    return "EMPTY_RESPONSE";
  }

  return "UNKNOWN_ERROR";
}

async function runProvider(provider, messages, parentSignal) {
  const controller = new AbortController();

  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, PROVIDER_TIMEOUT);

  const handleParentAbort = () => {
    controller.abort();
  };

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort();
    } else {
      parentSignal.addEventListener(
        "abort",
        handleParentAbort,
        { once: true }
      );
    }
  }

  try {
    if (controller.signal.aborted) {
      throw new Error("Request cancelled");
    }

    let reply;

    if (provider === "nvidia") {
      reply = await askNvidia(messages, {
        signal: controller.signal
      });
    } else if (provider === "groq") {
      reply = await askGroq(messages, {
        signal: controller.signal
      });
    } else if (provider === "gemini") {
      reply = await askGemini(messages, {
        signal: controller.signal
      });
    } else {
      throw new Error("Unknown AI provider");
    }

    if (controller.signal.aborted) {
      throw new Error("Provider request cancelled");
    }

    if (typeof reply !== "string" || !reply.trim()) {
      throw new Error(`${provider} returned an empty response`);
    }

    return {
      reply: reply.trim(),
      provider,
      model: getProviderModel(provider)
    };

  } catch (error) {
    if (parentSignal?.aborted) {
      throw new Error("AI request cancelled by user");
    }

    if (timedOut) {
      throw new Error(`${provider} request timed out`);
    }

    throw error;

  } finally {
    clearTimeout(timeoutId);

    if (parentSignal) {
      parentSignal.removeEventListener(
        "abort",
        handleParentAbort
      );
    }
  }
}

export async function askSingleProvider(
  message,
  provider,
  history = [],
  options = {}
) {
  const messages = [
    ...history,
    { role: "user", content: message }
  ];

  return runProvider(provider, messages, options.signal);
}

export async function askAI(
  message,
  provider,
  history = [],
  options = {}
) {
  const providers = getProviders(provider);

  const messages = [
    ...history,
    { role: "user", content: message }
  ];

  const errors = [];

  for (const currentProvider of providers) {
    if (options.signal?.aborted) {
      throw new Error("AI request cancelled by user");
    }

    try {
      console.log(`Trying AI provider: ${currentProvider}`);

      const result = await runProvider(
        currentProvider,
        messages,
        options.signal
      );

      console.log(
        `${currentProvider} response successful`
      );

      return result;

    } catch (error) {
      if (options.signal?.aborted) {
        throw new Error("AI request cancelled by user");
      }

      const errorType = getErrorType(error);

      console.log(
        `${currentProvider} failed:`,
        errorType,
        error.message
      );

      errors.push({
        provider: currentProvider,
        type: errorType,
        message: error.message
      });

      console.log("Trying next AI provider...");
    }
  }

  const finalError = new Error(
    "All AI providers failed. Please try again."
  );

  finalError.providerErrors = errors;

  throw finalError;
}

// Summarize old conversation messages
export async function summarizeConversation(
  messages,
  provider = "groq"
) {
  if (!messages || messages.length === 0) {
    return "";
  }

  const conversationText = messages.map((message) => {
    const role =
      message.role === "assistant" ? "Assistant" : "User";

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
