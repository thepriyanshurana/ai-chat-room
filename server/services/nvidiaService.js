
import OpenAI from "openai";

const nvidia = new OpenAI({
  baseURL: process.env.NVIDIA_BASE_URL,
  apiKey: process.env.NVIDIA_API_KEY
});

export async function askNvidia(messages) {
  const response = await nvidia.chat.completions.create({
    model: process.env.NVIDIA_MODEL,
    messages: messages,
    temperature: 0.7,
    max_tokens: 500
  });

  const choice = response.choices?.[0];

  if (!choice || !choice.message) {
    console.log("NVIDIA response:", JSON.stringify(response));
    throw new Error("NVIDIA returned an invalid response");
  }

  const reply = choice.message.content;

  if (typeof reply === "string" && reply.trim()) {
    return reply.trim();
  }

  // Check for text inside reasoning content
  if (
    typeof choice.message.reasoning_content === "string" &&
    choice.message.reasoning_content.trim()
  ) {
    return choice.message.reasoning_content.trim();
  }

  // Log actual response if no usable text is found
  console.log(
    "NVIDIA empty response:",
    JSON.stringify({
      finish_reason: choice.finish_reason,
      message: choice.message
    })
  );

  throw new Error("NVIDIA returned an empty response");
}
