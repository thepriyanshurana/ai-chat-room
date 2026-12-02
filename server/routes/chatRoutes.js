
import express from "express";

import protect from "../middleware/authMiddleware.js";
import aiLimiter from "../middleware/rateLimitMiddleware.js";

import {
  createConversation,
  getConversations,
  getMessages,
  addMessage,
  deleteConversation,
  renameConversation
} from "../controllers/chatController.js";

const router = express.Router();

router.use(protect);

router.post("/", createConversation);
router.get("/", getConversations);

router.patch("/:id/rename", renameConversation);

router.get("/:id/messages", getMessages);
router.post("/:id/messages", aiLimiter, addMessage);

router.delete("/:id", deleteConversation);

export default router;
