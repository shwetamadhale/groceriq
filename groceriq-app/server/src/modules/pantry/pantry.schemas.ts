import { z } from "zod";

const categoryEnum = z.enum([
  "PRODUCE",
  "DAIRY",
  "MEAT",
  "PANTRY",
  "FROZEN",
  "BEVERAGES",
  "SNACKS",
  "OTHER",
]);

// Shared field rules, with NO defaults (see note below)
const fields = {
  name: z.string().trim().min(1).max(100),
  category: categoryEnum,
  quantity: z.number().positive().max(100000),
  unit: z.string().trim().min(1).max(20),
  price: z.number().min(0).max(1000000).nullable().optional(),
  expiryDate: z.coerce.date().nullable().optional(),
};

export const createItemSchema = z.object({
  ...fields,
  category: fields.category.default("OTHER"),
  quantity: fields.quantity.default(1),
  unit: fields.unit.default("pcs"),
});

export const updateItemSchema = z
  .object(fields)
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update",
  });

export const listQuerySchema = z.object({
  category: categoryEnum.optional(),
  search: z.string().trim().min(1).optional(),
  sort: z.enum(["expiry", "newest", "name"]).default("expiry"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const expiringQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(60).default(7),
});