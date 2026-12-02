import { z } from "zod";

const ingredient = z.object({
  name: z.string().min(1),
  quantity: z.coerce.string().min(1),
});

export const mealSchema = z.object({
  title: z.string().min(1),
  description: z.string(),
  cuisine: z.string(),
  prepMinutes: z.coerce.number().int().min(0),
  servings: z.coerce.number().int().min(1),
  usesFromPantry: z.array(ingredient),
  missingIngredients: z.array(
    ingredient.extend({ estimatedPrice: z.coerce.number().min(0) })
  ),
  steps: z.array(z.string().min(1)).min(1),
});

export const aiOutputSchema = z.object({
  meals: z.array(mealSchema).min(1),
});

export const suggestRequestSchema = z.object({
  count: z.number().int().min(1).max(5).default(3),
  mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]).optional(),
  maxExtraCost: z.number().min(0).optional(),
});

export type SuggestRequest = z.infer<typeof suggestRequestSchema>;