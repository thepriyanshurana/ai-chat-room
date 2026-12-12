
import { GoogleGenAI } from "@google/genai";

const GEMINI_TIMEOUT = 20000;
const GEMINI_MODEL = "gemini-3.8-flash";

const gemini = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: GEMINI_TIMEOUT
  }
});

export async function askGemini(messages, options = {}) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("Gemini API key is missing");
  }

  const contents = messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: [{ text: message.content }]
    }));

  const systemMessages = messages
    .filter((message) => message.role === "system")
    .map((message) => message.content);

  const config = {
    abortSignal: options.signal,
    httpOptions: {
      timeout: GEMINI_TIMEOUT
    }
  };

  if (systemMessages.length > 0) {
    config.systemInstruction = systemMessages.join("\n\n");
  }

  try {
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config
    });

    if (!response.text || !response.text.trim()) {
      throw new Error("Gemini returned an empty response");
    }

    return response.text.trim();

  } catch (error) {
    throw new Error(`Gemini failed: ${error.message}`);
  }
}
