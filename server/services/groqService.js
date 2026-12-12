
import OpenAI from "openai";

const GROQ_TIMEOUT = 20000;

const groq = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY,
  timeout: GROQ_TIMEOUT,
  maxRetries: 0
});

export async function askGroq(messages, options = {}) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("Groq API key is missing");
  }

  if (!process.env.GROQ_MODEL) {
    throw new Error("Groq model is missing");
  }

  const response = await groq.chat.completions.create(
    {
      model: process.env.GROQ_MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 500
    },
    {
      signal: options.signal,
      timeout: GROQ_TIMEOUT,
      maxRetries: 0
    }
  );

  const reply = response.choices?.[0]?.message?.content;

  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("Groq returned an empty response");
  }

  return reply.trim();
}
