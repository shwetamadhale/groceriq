import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { validate } from "../../middleware/validate";

const router = Router();

const tag = z.string().trim().toLowerCase().min(1).max(40);

const updateSchema = z
  .object({
    cuisines: z.array(tag).max(20),
    allergies: z.array(tag).max(20),
    dietaryTags: z.array(tag).max(20),
    spiceLevel: z.number().int().min(1).max(5),
    householdSize: z.number().int().min(1).max(10),
    onboardingDone: z.boolean(),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, {
    message: "Provide at least one field to update",
  });

router.get("/", async (req, res) => {
  const userId = req.userId as string;
  const preferences = await prisma.preference.findUnique({ where: { userId } });
  res.json(preferences);
});

router.put("/", validate(updateSchema), async (req, res) => {
  const userId = req.userId as string;
  const preferences = await prisma.preference.upsert({
    where: { userId },
    update: req.body,
    create: { ...req.body, userId },
  });
  res.json(preferences);
});

export default router;