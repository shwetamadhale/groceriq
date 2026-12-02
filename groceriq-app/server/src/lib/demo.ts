import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Category, ItemState, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (d: number) => new Date(Date.now() + d * DAY);

type ActiveSeed = {
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  price: number;
  expiryDays?: number;
};

// Items currently in the pantry, with a mix of expiry states
const ACTIVE: ActiveSeed[] = [
  { name: "Bell peppers", category: "PRODUCE", quantity: 3, unit: "pcs", price: 60, expiryDays: -1 },
  { name: "Spinach", category: "PRODUCE", quantity: 250, unit: "g", price: 40, expiryDays: 1 },
  { name: "Bread", category: "PANTRY", quantity: 1, unit: "loaf", price: 45, expiryDays: 2 },
  { name: "Tomatoes", category: "PRODUCE", quantity: 4, unit: "pcs", price: 30, expiryDays: 2 },
  { name: "Paneer", category: "DAIRY", quantity: 200, unit: "g", price: 90, expiryDays: 3 },
  { name: "Milk", category: "DAIRY", quantity: 1, unit: "litre", price: 60, expiryDays: 4 },
  { name: "Yogurt", category: "DAIRY", quantity: 500, unit: "g", price: 55, expiryDays: 6 },
  { name: "Onions", category: "PRODUCE", quantity: 1, unit: "kg", price: 35, expiryDays: 14 },
  { name: "Mango juice", category: "BEVERAGES", quantity: 1, unit: "litre", price: 110, expiryDays: 30 },
  { name: "Frozen peas", category: "FROZEN", quantity: 500, unit: "g", price: 80, expiryDays: 90 },
  { name: "Olive oil", category: "PANTRY", quantity: 500, unit: "ml", price: 450, expiryDays: 200 },
  { name: "Basmati rice", category: "PANTRY", quantity: 2, unit: "kg", price: 220 },
  { name: "Toor dal", category: "PANTRY", quantity: 1, unit: "kg", price: 150 },
  { name: "Chickpeas", category: "PANTRY", quantity: 500, unit: "g", price: 70 },
];

type RemovedSeed = {
  name: string;
  category: Category;
  price: number;
  createdDaysAgo: number;
  removedDaysAgo: number;
  state: ItemState;
};

// Things already eaten or thrown away in the last few weeks (feeds the waste stats)
const REMOVED: RemovedSeed[] = [
  { name: "Oats", category: "PANTRY", price: 140, createdDaysAgo: 20, removedDaysAgo: 12, state: "USED" },
  { name: "Cheese", category: "DAIRY", price: 120, createdDaysAgo: 14, removedDaysAgo: 8, state: "USED" },
  { name: "Eggs", category: "DAIRY", price: 90, createdDaysAgo: 12, removedDaysAgo: 6, state: "USED" },
  { name: "Cauliflower", category: "PRODUCE", price: 50, createdDaysAgo: 10, removedDaysAgo: 4, state: "USED" },
  { name: "Pasta", category: "PANTRY", price: 80, createdDaysAgo: 9, removedDaysAgo: 3, state: "USED" },
  { name: "Bananas", category: "PRODUCE", price: 40, createdDaysAgo: 8, removedDaysAgo: 2, state: "USED" },
  { name: "Lettuce", category: "PRODUCE", price: 60, createdDaysAgo: 10, removedDaysAgo: 2, state: "WASTED" },
  { name: "Mushrooms", category: "PRODUCE", price: 85, createdDaysAgo: 9, removedDaysAgo: 1, state: "WASTED" },
];

// Earlier months' shopping, so the spending chart has history
const HISTORY: [string, Category, number][] = [
  ["Vegetables", "PRODUCE", 650],
  ["Milk and curd", "DAIRY", 480],
  ["Rice and flour", "PANTRY", 820],
  ["Fruits", "PRODUCE", 390],
  ["Paneer and eggs", "DAIRY", 720],
  ["Snacks", "SNACKS", 560],
  ["Spices", "PANTRY", 910],
  ["Cooking oil", "PANTRY", 340],
];
const HISTORY_FACTORS = [1.0, 0.9, 1.1, 0.85, 0.95]; // 1 to 5 months ago

const MEAL = {
  title: "Palak Paneer",
  description: "Creamy spinach curry with paneer, made with the spinach that is about to expire.",
  cuisine: "indian",
  prepMinutes: 30,
  servings: 2,
  usesFromPantry: [
    { name: "Spinach", quantity: "250 g" },
    { name: "Paneer", quantity: "200 g" },
    { name: "Onions", quantity: "2 pcs" },
    { name: "Tomatoes", quantity: "2 pcs" },
  ],
  missingIngredients: [
    { name: "Garlic ginger paste", quantity: "1 tbsp", estimatedPrice: 50 },
    { name: "Garam masala", quantity: "1 tsp", estimatedPrice: 30 },
  ],
  steps: [
    "Blanch the spinach and blend it into a smooth puree.",
    "Saute chopped onions and tomatoes with the paste and spices.",
    "Add the puree and paneer cubes and simmer for 5 minutes.",
    "Serve hot with basmati rice.",
  ],
  extraCost: 80,
};

const monthStart = (monthsAgo: number) => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsAgo, 1));
};

async function seed(tx: Prisma.TransactionClient, userId: string) {
  await tx.pantryItem.createMany({
    data: ACTIVE.map((s) => ({
      userId,
      name: s.name,
      category: s.category,
      quantity: s.quantity,
      unit: s.unit,
      price: s.price,
      expiryDate: s.expiryDays === undefined ? null : daysFromNow(s.expiryDays),
    })),
  });

  await tx.pantryItem.createMany({
    data: REMOVED.map((s) => ({
      userId,
      name: s.name,
      category: s.category,
      quantity: 1,
      unit: "pack",
      price: s.price,
      state: s.state,
      createdAt: daysFromNow(-s.createdDaysAgo),
      removedAt: daysFromNow(-s.removedDaysAgo),
    })),
  });

  const history: Prisma.PantryItemCreateManyInput[] = [];
  HISTORY_FACTORS.forEach((factor, i) => {
    const start = monthStart(i + 1);
    HISTORY.forEach(([name, category, price], j) => {
      const createdAt = new Date(start.getTime() + (j * 3 + 2) * DAY);
      history.push({
        userId,
        name,
        category,
        quantity: 1,
        unit: "pack",
        price: Math.round(price * factor),
        state: "USED",
        createdAt,
        removedAt: new Date(createdAt.getTime() + 5 * DAY),
      });
    });
  });
  await tx.pantryItem.createMany({ data: history });

  await tx.budget.createMany({
    data: [0, 1, 2, 3, 4, 5].map((m) => ({
      userId,
      month: monthStart(m).toISOString().slice(0, 7),
      amount: 6000,
    })),
  });

  await tx.savedMeal.create({
    data: { userId, title: MEAL.title, content: MEAL as Prisma.InputJsonObject },
  });

  await tx.shoppingList.create({
    data: {
      userId,
      title: "Weekend shop",
      items: {
        create: [
          { name: "Garam masala", quantity: 1, unit: "tsp", estimatedPrice: 30, checked: true },
          { name: "Garlic ginger paste", quantity: 1, unit: "tbsp", estimatedPrice: 50 },
          { name: "Cream", quantity: 200, unit: "ml", estimatedPrice: 70 },
          { name: "Coriander", quantity: 1, unit: "bunch", estimatedPrice: 20, checked: true },
        ],
      },
    },
  });
}

export async function createDemoUser() {
  // Nobody logs in to a demo user with a password, so the hash only needs to be unguessable
  const passwordHash = await bcrypt.hash(randomUUID(), 4);

  return prisma.$transaction(
    async (tx) => {
      const user = await tx.user.create({
        data: {
          email: `demo-${randomUUID()}@demo.groceriq.app`,
          passwordHash,
          name: "Guest",
          isDemo: true,
          preferences: {
            create: {
              cuisines: ["indian", "italian"],
              dietaryTags: ["vegetarian"],
              allergies: ["peanut"],
              spiceLevel: 3,
              householdSize: 2,
              onboardingDone: true,
            },
          },
        },
        select: { id: true, email: true, name: true },
      });

      await seed(tx, user.id);
      return user;
    },
    { timeout: 20_000 }
  );
}

// Demo users and everything they own are removed after 24 hours (cascade delete)
export async function deleteExpiredDemoUsers() {
  await prisma.user.deleteMany({
    where: { isDemo: true, createdAt: { lt: new Date(Date.now() - DAY) } },
  });
}