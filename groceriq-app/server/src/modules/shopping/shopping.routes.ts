import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { validate } from "../../middleware/validate";
import { mergeMissingIngredients } from "./shopping.utils";
import { guessCategory } from "../../lib/category";


const router = Router();

const include = {
  items: { orderBy: { name: "asc" } },
} satisfies Prisma.ShoppingListInclude;

type ListWithItems = Prisma.ShoppingListGetPayload<{ include: typeof include }>;

const round2 = (n: number) => Math.round(n * 100) / 100;

function serialize(list: ListWithItems) {
  const items = list.items.map((i) => ({
    ...i,
    estimatedPrice: i.estimatedPrice === null ? null : Number(i.estimatedPrice),
  }));
  const estimatedTotal = round2(items.reduce((s, i) => s + (i.estimatedPrice ?? 0), 0));
  return { ...list, items, estimatedTotal };
}

const fromMealsSchema = z.object({
  mealIds: z.array(z.string().min(1)).min(1).max(10),
  title: z.string().trim().min(1).max(100).optional(),
});

const checkSchema = z.object({ checked: z.boolean() });

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const lists = await prisma.shoppingList.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include,
  });
  res.json(lists.map(serialize));
});

router.get("/:id", async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  const list = await prisma.shoppingList.findFirst({ where: { id, userId }, include });
  if (!list) throw new AppError(404, "Shopping list not found");

  res.json(serialize(list));
});

router.post("/from-meals", validate(fromMealsSchema), async (req, res) => {
  const userId = req.userId as string;

  const meals = await prisma.savedMeal.findMany({
    where: { userId, id: { in: req.body.mealIds } },
  });
  if (meals.length === 0) throw new AppError(404, "No matching saved meals");

  const lines = mergeMissingIngredients(meals.map((m) => m.content));
  if (lines.length === 0) {
    throw new AppError(400, "Those meals need no extra ingredients");
  }

  const list = await prisma.shoppingList.create({
    data: {
      userId,
      title: req.body.title ?? `Shopping list ${new Date().toISOString().slice(0, 10)}`,
      items: { create: lines },
    },
    include,
  });

  res.status(201).json(serialize(list));
});

router.patch("/items/:itemId", validate(checkSchema), async (req, res) => {
  const userId = req.userId as string;
  const itemId = req.params.itemId as string;

  const item = await prisma.shoppingListItem.findFirst({
    where: { id: itemId, list: { userId } },
  });
  if (!item) throw new AppError(404, "Item not found");

  const updated = await prisma.shoppingListItem.update({
    where: { id: itemId },
    data: { checked: req.body.checked },
  });

  res.json({
    ...updated,
    estimatedPrice: updated.estimatedPrice === null ? null : Number(updated.estimatedPrice),
  });
});



// Move everything that was ticked into the pantry, and remove it from the list
router.post("/:id/receive", async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  const list = await prisma.shoppingList.findFirst({ where: { id, userId }, include });
  if (!list) throw new AppError(404, "Shopping list not found");

  const bought = list.items.filter((i) => i.checked);
  if (bought.length === 0) {
    throw new AppError(400, "Tick the items you bought first");
  }

  const ops: Prisma.PrismaPromise<unknown>[] = [
    prisma.pantryItem.createMany({
      data: bought.map((i) => ({
        userId,
        name: i.name,
        category: guessCategory(i.name),
        quantity: i.quantity,
        unit: i.unit,
        price: i.estimatedPrice,
      })),
    }),
    prisma.shoppingListItem.deleteMany({ where: { id: { in: bought.map((i) => i.id) } } }),
  ];

  const listFinished = bought.length === list.items.length;
  if (listFinished) ops.push(prisma.shoppingList.delete({ where: { id } }));

  // All steps succeed together or none of them do
  await prisma.$transaction(ops);

  res.json({ added: bought.length, listDeleted: listFinished });
});




router.delete("/:id", async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  const list = await prisma.shoppingList.findFirst({ where: { id, userId } });
  if (!list) throw new AppError(404, "Shopping list not found");

  await prisma.shoppingList.delete({ where: { id } });
  res.status(204).send();
});

export default router;