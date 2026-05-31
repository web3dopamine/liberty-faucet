import rateLimit from "express-rate-limit";

/**
 * Burst protection: 10 requests per hour per IP across all routes.
 * Daily per-IP drip limit is enforced separately in the /drip handler
 * via Postgres so it survives container restarts.
 */
export const ipLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, slow down." }
});
