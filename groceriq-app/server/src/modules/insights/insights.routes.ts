import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";

const router = Router();

const querySchema = z.object({
  months: z.coerce.number().int().min(1).max(12).default(6),
});

const round2 = (n: number) => Math.round(n * 100) / 100;
const monthKey = (d: Date) => d.toISOString().slice(0, 7); // "2026-12" (UTC)
const DAY = 24 * 60 * 60 * 1000;

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const { months } = querySchema.parse(req.query);

  const now = new Date();
  const thisMonth = monthKey(now);

  // The months shown on the chart, oldest first
  const monthKeys: string[] = [];
  for (let i = 0; i < months; i++) {
    monthKeys.push(
      monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1) + i, 1)))
    );
  }
  const windowStart = new Date(`${monthKeys[0]}-01T00:00:00.000Z`);

  const [purchased, removed, budgets, expiringSoon, active] = await Promise.all([
    prisma.pantryItem.findMany({
      where: { userId, createdAt: { gte: windowStart }, price: { not: null } },
      select: { createdAt: true, category: true, price: true },
    }),
    prisma.pantryItem.findMany({
      where: {
        userId,
        state: { in: ["USED", "WASTED"] },
        removedAt: { gte: new Date(Date.now() - 30 * DAY) },
      },
      select: { state: true, price: true },
    }),
    prisma.budget.findMany({ where: { userId, month: { in: monthKeys } } }),
    prisma.pantryItem.count({
      where: {
        userId,
        state: "ACTIVE",
        expiryDate: { not: null, lte: new Date(Date.now() + 3 * DAY) },
      },
    }),
    prisma.pantryItem.count({ where: { userId, state: "ACTIVE" } }),
  ]);

  // Spend per month, and this month's spend per category
  const spentByMonth = new Map<string, number>(monthKeys.map((k) => [k, 0]));
  const spentByCategory = new Map<string, number>();

  for (const p of purchased) {
    const price = Number(p.price);
    const key = monthKey(p.createdAt);
    if (spentByMonth.has(key)) spentByMonth.set(key, (spentByMonth.get(key) ?? 0) + price);
    if (key === thisMonth) {
      spentByCategory.set(p.category, (spentByCategory.get(p.category) ?? 0) + price);
    }
  }

  const budgetByMonth = new Map(budgets.map((b) => [b.month, Number(b.amount)]));

  const monthly = monthKeys.map((month) => ({
    month,
    spent: round2(spentByMonth.get(month) ?? 0),
    budget: budgetByMonth.get(month) ?? null,
  }));

  const spent = round2(spentByMonth.get(thisMonth) ?? 0);
  const budget = budgetByMonth.get(thisMonth) ?? null;

  // Waste over the last 30 days
  let used = 0;
  let wasted = 0;
  let usedValue = 0;
  let wastedValue = 0;
  for (const r of removed) {
    const value = r.price ? Number(r.price) : 0;
    if (r.state === "USED") {
      used++;
      usedValue += value;
    } else {
      wasted++;
      wastedValue += value;
    }
  }

  res.json({
    month: thisMonth,
    budget,
    spent,
    remaining: budget === null ? null : round2(budget - spent),
    monthly,
    byCategory: [...spentByCategory.entries()]
      .map(([category, amount]) => ({ category, amount: round2(amount) }))
      .sort((a, b) => b.amount - a.amount),
    waste: {
      used,
      wasted,
      usedValue: round2(usedValue),
      wastedValue: round2(wastedValue),
      rate: used + wasted === 0 ? null : Math.round((wasted / (used + wasted)) * 100),
    },
    pantry: { active, expiringSoon },
  });
});

export default router;