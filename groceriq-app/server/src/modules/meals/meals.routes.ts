import { Router } from "express";
import { suggestRequestSchema } from "./meals.schemas";
import { suggestMeals } from "./meals.service";

const router = Router();

router.post("/suggest", async (req, res) => {
  const userId = req.userId as string;
  const opts = suggestRequestSchema.parse(req.body ?? {});
  res.json(await suggestMeals(userId, opts));
});

export default router;