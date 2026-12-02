import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import multer from "multer";
import { createRateLimiter } from "./utils/rateLimiter.utils.js";

const app = express();
app.disable("x-powered-by");

// Trust first proxy on Render/Vercel so req.ip & secure cookies behave accurately
app.set("trust proxy", 1);

const allowedOrigins = [
    process.env.VITE_FRONTEND_URL,
    process.env.LOCAL_URL,
    ...(process.env.NODE_ENV !== "production" ? ["http://localhost:5173"] : []),
].filter(Boolean);

app.use(
    cors({
        origin(origin, callback) {
            // Allow non-browser clients (curl/health checks) or explicitly allow-listed origins
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
        },
        methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
        credentials: true,
    })
);

// Basic security headers
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
});

app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(cookieParser());

const apiRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 120,
    message: "Too many API requests.",
});

app.use("/api/lt", apiRateLimiter);

import userRoute from "./routes/user.routes.js";
import messageRouter from "./routes/message.routes.js";
import chatRouter from "./routes/chat.routes.js";

app.use("/api/lt/user", userRoute);
app.use("/api/lt/msg", messageRouter);
app.use("/api/lt/chat", chatRouter);

app.get("/api/lt/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

// Global error handler — never expose internal stack traces to production clients
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof multer.MulterError) {
        const msg =
            err.code === "LIMIT_FILE_SIZE"
                ? "Uploaded file exceeds the maximum allowed size."
                : err.message;
        return res.status(400).json({
            statusCode: 400,
            success: false,
            message: msg,
        });
    }

    if (err?.message === "Not allowed by CORS") {
        return res.status(403).json({
            statusCode: 403,
            success: false,
            message: "Origin not allowed by CORS",
        });
    }

    if (err?.name === "CastError") {
        return res.status(400).json({
            statusCode: 400,
            success: false,
            message: "Invalid resource identifier",
        });
    }

    if (err?.code === 11000) {
        return res.status(409).json({
            statusCode: 409,
            success: false,
            message: "A record with this value already exists",
        });
    }

    const statusCode = Number(err?.statusCode) || 500;
    const isProd = process.env.NODE_ENV === "production";
    const message =
        statusCode >= 500 && isProd
            ? "Internal server error"
            : err?.message || "Internal server error";

    if (statusCode >= 500) {
        console.error("Server error:", err?.message || err);
    }

    return res.status(statusCode).json({
        statusCode,
        success: false,
        message,
        ...(err?.errors?.length ? { errors: err.errors } : {}),
    });
});

export { app };
