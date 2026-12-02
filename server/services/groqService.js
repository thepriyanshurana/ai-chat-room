
import OpenAI from "openai";

const groq = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY
});

export async function askGroq(messages) {
  const response = await groq.chat.completions.create({
    model: process.env.GROQ_MODEL,
    messages: messages,
    temperature: 0.7,
    max_tokens: 500
  });

  return response.choices[0].message.content;
}
