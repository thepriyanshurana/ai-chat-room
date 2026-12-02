
import rateLimit from "express-rate-limit";

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,

  keyGenerator: (req) => req.user._id.toString(),

  message: {
    success: false,
    message: "Too many AI requests. Please try again after one minute."
  },

  standardHeaders: true,
  legacyHeaders: false
});

export default aiLimiter;
