import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../lib/errors";
import { validate } from "../../middleware/validate";
import { mealSchema } from "../meals/meals.schemas";

const router = Router();

const saveMealSchema = mealSchema.extend({
  extraCost: z.number().min(0).optional(),
});

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const meals = await prisma.savedMeal.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  res.json(meals);
});

router.post("/", validate(saveMealSchema), async (req, res) => {
  const userId = req.userId as string;
  const meal = await prisma.savedMeal.create({
    data: { userId, title: req.body.title, content: req.body },
  });
  res.status(201).json(meal);
});

router.delete("/:id", async (req, res) => {
  const userId = req.userId as string;
  const id = req.params.id as string;

  const meal = await prisma.savedMeal.findFirst({ where: { id, userId } });
  if (!meal) throw new AppError(404, "Saved meal not found");

  await prisma.savedMeal.delete({ where: { id } });
  res.status(204).send();
});

export default router;