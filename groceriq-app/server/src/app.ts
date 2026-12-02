import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import authRoutes from "./modules/auth/auth.routes";
import pantryRoutes from "./modules/pantry/pantry.routes";
import preferencesRoutes from "./modules/preferences/preferences.routes";
import budgetRoutes from "./modules/budget/budget.routes";
import mealsRoutes from "./modules/meals/meals.routes";
import savedMealsRoutes from "./modules/saved-meals/saved-meals.routes";
import shoppingRoutes from "./modules/shopping/shopping.routes";
import insightsRoutes from "./modules/insights/insights.routes";
import { requireAuth } from "./middleware/auth";
import { dailyCap } from "./middleware/dailyCap";
import { errorHandler } from "./middleware/error";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL }));
  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", db: "up" });
    } catch {
      res.status(503).json({ status: "error", db: "down" });
    }
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many attempts, try again later" },
  });

  // Creating a demo account is expensive, so it gets its own, stricter limit per IP
  const demoLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many demo accounts created, try again later" },
  });

  // Per logged-in user
  const aiUserLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.userId as string,
    message: { error: "AI limit reached for this hour, try again later" },
  });

  // Per network address, so creating many demo accounts cannot bypass the user limit
  const aiIpLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many AI requests from this network, try again later" },
  });

  app.use("/api/auth/demo", demoLimiter);
  app.use("/api/auth", authLimiter, authRoutes);
  app.use("/api/pantry", requireAuth, pantryRoutes);
  app.use("/api/preferences", requireAuth, preferencesRoutes);
  app.use("/api/budget", requireAuth, budgetRoutes);
  app.use(
    "/api/meals",
    requireAuth,
    aiUserLimiter,
    aiIpLimiter,
    dailyCap(env.AI_DAILY_CAP),
    mealsRoutes
  );
  app.use("/api/saved-meals", requireAuth, savedMealsRoutes);
  app.use("/api/shopping-lists", requireAuth, shoppingRoutes);
  app.use("/api/insights", requireAuth, insightsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  app.use(errorHandler);

  return app;
}