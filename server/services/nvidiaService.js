
import OpenAI from "openai";

const NVIDIA_TIMEOUT = 20000;

const nvidia = new OpenAI({
  baseURL: process.env.NVIDIA_BASE_URL,
  apiKey: process.env.NVIDIA_API_KEY,
  timeout: NVIDIA_TIMEOUT,
  maxRetries: 0
});

export async function askNvidia(messages, options = {}) {
  if (!process.env.NVIDIA_API_KEY) {
    throw new Error("NVIDIA API key is missing");
  }

  if (!process.env.NVIDIA_MODEL) {
    throw new Error("NVIDIA model is missing");
  }

  const response = await nvidia.chat.completions.create(
    {
      model: process.env.NVIDIA_MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 500
    },
    {
      signal: options.signal,
      timeout: NVIDIA_TIMEOUT,
      maxRetries: 0
    }
  );

  const choice = response.choices?.[0];

  if (!choice?.message) {
    throw new Error("NVIDIA returned an invalid response");
  }

  const reply = choice.message.content;

  if (typeof reply === "string" && reply.trim()) {
    return reply.trim();
  }

  if (
    typeof choice.message.reasoning_content === "string" &&
    choice.message.reasoning_content.trim()
  ) {
    return choice.message.reasoning_content.trim();
  }

  throw new Error("NVIDIA returned an empty response");
}
