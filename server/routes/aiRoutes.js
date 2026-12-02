
import express from "express";

import protect from "../middleware/authMiddleware.js";
import aiLimiter from "../middleware/rateLimitMiddleware.js";

import {
  testAI,
  compareAI
} from "../controllers/aiController.js";

const router = express.Router();

router.post("/test", testAI);

// Compare mode requires login and rate limiting
router.post("/compare", protect, aiLimiter, compareAI);

export default router;
