import { Router } from "express";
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

async function findOwned(id: string, userId: string) {
  const item = await prisma.pantryItem.findFirst({ where: { id, userId } });
  if (!item) throw new AppError(404, "Item not found");
  return item;
}

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const { category, search, sort, page, limit } = listQuerySchema.parse(req.query);

  const where: Prisma.PantryItemWhereInput = {
    userId,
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
    where: { userId, expiryDate: { not: null, lte: cutoff } },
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

router.delete("/:id", async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  await findOwned(id, userId);
  await prisma.pantryItem.delete({ where: { id } });

  res.status(204).send();
});

export default router;