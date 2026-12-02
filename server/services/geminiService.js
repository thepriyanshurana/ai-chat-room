
import { GoogleGenAI } from "@google/genai";

const gemini = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

export async function askGemini(messages) {
  const contents = messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }]
  }));

  const response = await gemini.models.generateContent({
    model: "gemini-3.8-flash",
    contents: contents
  });

  return response.text;
}
