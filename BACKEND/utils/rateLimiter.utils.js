import apiError from "./apiError.utils.js";

/**
 * Lightweight sliding-window rate limiter suitable for single-instance Node deployments.
 * Tracks request timestamps per key (e.g., IP or IP + phoneNum) and prunes expired buckets.
 */
export const createRateLimiter = ({
    windowMs = 15 * 60 * 1000,
    maxRequests = 100,
    keyGenerator = (req) => req.ip || req.headers["x-forwarded-for"] || "unknown",
    message = "Too many requests, please try again later.",
} = {}) => {
    const hits = new Map();

    // Periodically clean stale entries so memory stays bounded
    const cleanupInterval = setInterval(() => {
        const now = Date.now();
        for (const [key, timestamps] of hits.entries()) {
            const valid = timestamps.filter((t) => now - t < windowMs);
            if (valid.length === 0) {
                hits.delete(key);
            } else {
                hits.set(key, valid);
            }
        }
    }, Math.min(windowMs, 5 * 60 * 1000));

    // Allow process to exit cleanly during tests/CLI runs
    if (cleanupInterval.unref) cleanupInterval.unref();

    return (req, res, next) => {
        const now = Date.now();
        const key = String(keyGenerator(req));
        const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);

        if (recent.length >= maxRequests) {
            const retryAfterSec = Math.ceil((windowMs - (now - recent[0])) / 1000);
            res.setHeader("Retry-After", String(Math.max(1, retryAfterSec)));
            return next(new apiError(429, `${message} Try again in ${retryAfterSec}s.`));
        }

        recent.push(now);
        hits.set(key, recent);
        next();
    };
};
