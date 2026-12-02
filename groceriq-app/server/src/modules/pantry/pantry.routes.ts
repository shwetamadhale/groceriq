import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { withExpiry } from "../../lib/expiry";
import { validate } from "../../middleware/validate";
import {
  createItemSchema,
  updateItemSchema,
  listQuerySchema,
  expiringQuerySchema,
} from "./pantry.schemas";

const router = Router();

const consumeSchema = z.object({ outcome: z.enum(["USED", "WASTED"]) });

// Only items that are still in the pantry can be changed
async function findOwned(id: string, userId: string) {
  const item = await prisma.pantryItem.findFirst({
    where: { id, userId, state: "ACTIVE" },
  });
  if (!item) throw new AppError(404, "Item not found");
  return item;
}

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const { category, search, sort, page, limit } = listQuerySchema.parse(req.query);

  const where: Prisma.PantryItemWhereInput = {
    userId,
    state: "ACTIVE",
    ...(category && { category }),
    ...(search && { name: { contains: search, mode: "insensitive" } }),
  };

  const orderBy: Prisma.PantryItemOrderByWithRelationInput =
    sort === "name"
      ? { name: "asc" }
      : sort === "newest"
        ? { createdAt: "desc" }
        : { expiryDate: { sort: "asc", nulls: "last" } };

  const [items, total] = await Promise.all([
    prisma.pantryItem.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.pantryItem.count({ where }),
  ]);

  res.json({
    items: items.map(withExpiry),
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

router.get("/expiring", async (req, res) => {
  const userId = req.userId as string;
  const { days } = expiringQuerySchema.parse(req.query);

  const cutoff = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const items = await prisma.pantryItem.findMany({
    where: { userId, state: "ACTIVE", expiryDate: { not: null, lte: cutoff } },
    orderBy: { expiryDate: "asc" },
  });

  res.json({ days, items: items.map(withExpiry) });
});

router.post("/", validate(createItemSchema), async (req, res) => {
  const userId = req.userId as string;

  const item = await prisma.pantryItem.create({
    data: { ...req.body, userId },
  });

  res.status(201).json(withExpiry(item));
});

router.patch("/:id", validate(updateItemSchema), async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  await findOwned(id, userId);

  const item = await prisma.pantryItem.update({
    where: { id },
    data: req.body,
  });

  res.json(withExpiry(item));
});

// Mark an item as eaten/used or thrown away (kept in the database for insights)
router.post("/:id/consume", validate(consumeSchema), async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  await findOwned(id, userId);

  const item = await prisma.pantryItem.update({
    where: { id },
    data: { state: req.body.outcome, removedAt: new Date() },
  });

  res.json(withExpiry(item));
});

// Real delete, for fixing mistakes such as items added by accident
router.delete("/:id", async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  await findOwned(id, userId);
  await prisma.pantryItem.delete({ where: { id } });

  res.status(204).send();
});

export default router;