import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import { allowedOrigins, env } from "./config/env.js";
import { globalApiLimiter } from "./middleware/rateLimiter.js";
import { transportEncryptionMiddleware } from "./middleware/transportEncryption.js";
import { sanitizeRequestMiddleware } from "./middleware/validate.js";
import apiRoutes from "./routes/index.js";

const app = express();

app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "same-site" },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-session-id",
      "x-encrypted-payload",
    ],
  })
);

if (env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

app.use(globalApiLimiter);
app.use(cookieParser());
app.use(express.json({ limit: "30mb" }));
app.use(express.urlencoded({ extended: true, limit: "4mb" }));
app.use(sanitizeRequestMiddleware);

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Car Rental Platform API",
    version: "1.0.0",
  });
});

app.use("/api", (req, res, next) => {
  if (req.path === "/security/handshake" || req.path === "/health") {
    return next();
  }
  return transportEncryptionMiddleware(req, res, next);
});

app.use("/api", apiRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

app.use((error, req, res, next) => {
  void next;
  const statusCode = error.statusCode || error.status || 500;
  if (env.NODE_ENV !== "production") {
    console.error(error);
  }
  const message =
    error.type === "entity.too.large"
      ? "Uploaded payload exceeds the maximum allowed size. Keep each image under 2 MB."
      : env.NODE_ENV === "production" && statusCode === 500
      ? "Internal server error"
      : error.message || "Internal server error";

  res.status(statusCode).json({
    success: false,
    code: error.type === "entity.too.large" ? "PAYLOAD_TOO_LARGE" : error.code || "SERVER_ERROR",
    message,
  });
});

export default app;
