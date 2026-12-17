import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import apiRouter from "./routes";

dotenv.config({ path: process.env.NODE_ENV === "test" ? ".env.test" : ".env" });

if (
  process.env.NODE_ENV === "test" &&
  !process.env.DATABASE_URL?.includes("driver_hisob_test")
) {
  throw new Error(
    "SAFETY ABORT: Test environment must use driver_hisob_test, not the dev/prod database."
  );
}

export const app = express();

const rawOrigins = process.env.FRONTEND_ORIGIN || "http://localhost:3000";
const allowedOrigins = rawOrigins
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

if (process.env.TRUST_PROXY === "true") {
  app.set("trust proxy", 1);
}

const corsOptions: cors.CorsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const isWildcardMatch = allowedOrigins.some((pattern) => {
      if (!pattern.includes("*")) return false;
      const regex = new RegExp(
        "^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$"
      );
      return regex.test(origin);
    });
    const isDevTunnel =
      process.env.NODE_ENV !== "production" &&
      /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(origin);

    if (isWildcardMatch || isDevTunnel) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["Content-Disposition"],
};

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

// Lightweight global per-IP API rate limiter (300 requests/minute)
const ipBuckets = new Map<string, { count: number; resetAt: number }>();
app.use("/api", (req, res, next) => {
  if (process.env.NODE_ENV === "test") return next();
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const bucket = ipBuckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  bucket.count += 1;
  if (bucket.count > 300) {
    return res.status(429).json({ error: "Too many requests. Please slow down." });
  }
  return next();
});

app.use("/api", apiRouter);
