
import "dotenv/config";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL);

redis.on("connect", () => {
  console.log("Redis Connected Successfully");
});

redis.on("error", (error) => {
  console.log("Redis Connection Error:", error.message);
});

export default redis;
