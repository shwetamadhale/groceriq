import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { validate } from "../../middleware/validate";

const router = Router();

const monthRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
const currentMonth = () => new Date().toISOString().slice(0, 7);

const setBudgetSchema = z.object({
  amount: z.number().positive().max(10000000),
  month: z.string().regex(monthRegex).optional(),
});

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const month = z.string().regex(monthRegex).catch(currentMonth()).parse(req.query.month);

  const budget = await prisma.budget.findUnique({
    where: { userId_month: { userId, month } },
  });

  res.json({ month, amount: budget ? Number(budget.amount) : null });
});

router.put("/", validate(setBudgetSchema), async (req, res) => {
  const userId = req.userId as string;
  const month = req.body.month ?? currentMonth();

  const budget = await prisma.budget.upsert({
    where: { userId_month: { userId, month } },
    update: { amount: req.body.amount },
    create: { userId, month, amount: req.body.amount },
  });

  res.json({ month: budget.month, amount: Number(budget.amount) });
});

export default router;