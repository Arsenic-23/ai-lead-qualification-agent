import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import dotenv from "dotenv";

import leadsRouter from "./routes/leads.js";
import dashboardRouter from "./routes/dashboard.js";
import webhookRouter from "./routes/webhook.js";
import { errorHandler } from "./middleware/errorHandler.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Security & Middleware ────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(morgan("dev"));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting — 100 requests per 15 min per IP
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});
app.use("/api/", limiter);

// ─── Serve Frontend ───────────────────────────────────────────
import path from "path";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(__dirname, "..", "frontend")));

// ─── API Routes ───────────────────────────────────────────────
app.use("/api/leads", leadsRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/webhook", webhookRouter);

// ─── Health Check ─────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  res.json({
    status: "healthy",
    version: "1.0.0",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ─── SPA Fallback ─────────────────────────────────────────────
app.get("/dashboard", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "frontend", "dashboard.html"));
});
app.get("/", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "frontend", "index.html"));
});

// ─── Error Handler ────────────────────────────────────────────
app.use(errorHandler);

// ─── Start ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════════╗
  ║   🚀  AI Lead Qualification Agent               ║
  ║   🌐  http://localhost:${PORT}                     ║
  ║   📊  http://localhost:${PORT}/dashboard            ║
  ║   🔗  API: http://localhost:${PORT}/api/leads       ║
  ╚══════════════════════════════════════════════════╝
  `);
});

export default app;
