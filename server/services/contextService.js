
import redis from "../config/redis.js";

// Get cached messages
export async function getCachedMessages(conversationId) {
  try {
    const messages = await redis.get(`chat:${conversationId}`);

    if (!messages) {
      return null;
    }

    return JSON.parse(messages);

  } catch (error) {
    console.log("Redis Cache Read Failed:", error.message);
    return null;
  }
}

// Save messages in Redis
export async function cacheMessages(conversationId, messages) {
  try {
    await redis.set(
      `chat:${conversationId}`,
      JSON.stringify(messages),
      "EX",
      3600
    );

  } catch (error) {
    console.log("Redis Cache Write Failed:", error.message);
  }
}

// Clear cached messages
export async function clearCachedMessages(conversationId) {
  try {
    await redis.del(`chat:${conversationId}`);

  } catch (error) {
    console.log("Redis Cache Delete Failed:", error.message);
  }
}
