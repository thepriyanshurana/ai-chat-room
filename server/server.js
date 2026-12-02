
import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import helmet from "helmet";

import connectDB from "./config/db.js";
import redis from "./config/redis.js";

import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";

const app = express();

// Security headers
app.use(helmet());

// CORS configuration
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));

// Request body size limits
app.use(express.json({
  limit: "1mb"
}));

app.use(express.urlencoded({
  extended: true,
  limit: "1mb"
}));

app.use(cookieParser());

// Rate limiter: 10 AI requests per minute per IP
const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI requests. Please try again after one minute."
  }
});

// Apply rate limiting only to AI requests
app.use((req, res, next) => {
  const isChatMessage =
    req.method === "POST" &&
    /^\/api\/chats\/[^/]+\/messages\/?$/.test(req.path);

  const isCompareRequest =
    req.method === "POST" &&
    req.path === "/api/ai/compare";

  if (isChatMessage || isCompareRequest) {
    return aiRateLimiter(req, res, next);
  }

  next();
});

// Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Chat Room Backend is running!"
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/ai", aiRoutes);

// Handle request errors
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large. Maximum size is 1 MB."
    });
  }

  if (error instanceof SyntaxError && error.status === 400) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body"
    });
  }

  console.log("Server Error:", error.message);

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    await redis.ping();

    console.log("Redis Connected Successfully");

    app.listen(PORT, () => {
      console.log(`Chat Room Server running on port ${PORT}`);
    });

  } catch (error) {
    console.log("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
