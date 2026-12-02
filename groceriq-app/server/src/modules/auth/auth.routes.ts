import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { AppError } from "../../lib/errors";
import { validate } from "../../middleware/validate";
import { requireAuth } from "../../middleware/auth";
import { registerSchema, loginSchema } from "./auth.schemas";
import { createDemoUser, deleteExpiredDemoUsers } from "../../lib/demo";


const router = Router();

function signToken(userId: string) {
  return jwt.sign({}, env.JWT_SECRET, { subject: userId, expiresIn: "7d" });
}

router.post("/register", validate(registerSchema), async (req, res) => {
  const { email, password, name } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError(409, "Email already registered");

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: { email, passwordHash, name, preferences: { create: {} } },
    select: { id: true, email: true, name: true },
  });

  res.status(201).json({ token: signToken(user.id), user });
});

router.post("/login", validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = user && (await bcrypt.compare(password, user.passwordHash));

  if (!user || !passwordOk) {
    throw new AppError(401, "Invalid email or password");
  }

  res.json({
    token: signToken(user.id),
    user: { id: user.id, email: user.email, name: user.name },
  });
});


router.post("/demo", async (_req, res) => {
  // Clean up old demo accounts in the background; a failure here must not block the visitor
  deleteExpiredDemoUsers().catch((err) => console.error("Demo cleanup failed", err));

  const user = await createDemoUser();
  res.status(201).json({ token: signToken(user.id), user });
});


router.get("/me", requireAuth, async (req, res) => {
  const userId = req.userId as string;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      isDemo: true,
      preferences: { select: { onboardingDone: true } },
    },
  });

  if (!user) throw new AppError(401, "User no longer exists");
  res.json({ user });
});

export default router;