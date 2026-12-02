import { mealSchema } from "../meals/meals.schemas";

const round2 = (n: number) => Math.round(n * 100) / 100;

// "1 tbsp" -> { 1, "tbsp" }, "1/2 cup" -> { 0.5, "cup" }, "a pinch" -> { 1, "a pinch" }
export function parseQuantity(raw: string): { quantity: number; unit: string } {
  const m = raw.trim().match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*(.*)$/);
  if (!m) return { quantity: 1, unit: raw.trim() || "pcs" };

  let quantity = parseFloat(m[1]);
  const denominator = m[2] ? parseInt(m[2], 10) : 0;
  if (denominator > 0) quantity = quantity / denominator;

  return { quantity, unit: m[3].trim() || "pcs" };
}

type Line = { name: string; quantity: number; unit: string; estimatedPrice: number };

// Combine the missing ingredients of several meals; same name + same unit are added together
export function mergeMissingIngredients(contents: unknown[]): Line[] {
  const merged = new Map<string, Line>();

  for (const content of contents) {
    const meal = mealSchema.safeParse(content);
    if (!meal.success) continue;

    for (const ing of meal.data.missingIngredients) {
      const { quantity, unit } = parseQuantity(ing.quantity);
      const key = `${ing.name.trim().toLowerCase()}|${unit.toLowerCase()}`;
      const existing = merged.get(key);

      if (existing) {
        existing.quantity += quantity;
        existing.estimatedPrice += ing.estimatedPrice;
      } else {
        merged.set(key, {
          name: ing.name.trim(),
          quantity,
          unit,
          estimatedPrice: ing.estimatedPrice,
        });
      }
    }
  }

  return [...merged.values()].map((l) => ({
    ...l,
    quantity: round2(l.quantity),
    estimatedPrice: round2(l.estimatedPrice),
  }));
}