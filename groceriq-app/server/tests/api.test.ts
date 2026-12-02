import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Replace the real Gemini client so tests never touch the network or use quota.
// vi.mock is hoisted above the imports below.
vi.mock("../src/lib/gemini", () => ({ generateJson: vi.fn() }));

import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { generateJson } from "../src/lib/gemini";
import { AppError } from "../src/lib/errors";

const app = createApp();
const mockedGenerate = vi.mocked(generateJson);

const DAY = 24 * 60 * 60 * 1000;
const run = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
const emailA = `a-${run}@test.groceriq.local`;
const emailB = `b-${run}@test.groceriq.local`;
const password = "Password123";

let tokenA = "";
let tokenB = "";
let demoUserId: string | null = null;

const as = (token: string) => ({ Authorization: `Bearer ${token}` });

const goodMeal = (overrides: Record<string, unknown> = {}) => ({
  title: "Spinach Curry",
  description: "A tasty curry",
  cuisine: "indian",
  prepMinutes: 20,
  servings: 2,
  usesFromPantry: [{ name: "Spinach", quantity: "250 g" }],
  missingIngredients: [
    { name: "Cream", quantity: "100 ml", estimatedPrice: 10 },
    { name: "Garam masala", quantity: "1 tsp", estimatedPrice: 5.5 },
  ],
  steps: ["Cook it."],
  ...overrides,
});

beforeAll(async () => {
  // Clean up leftovers from any interrupted earlier run
  await prisma.user.deleteMany({ where: { email: { endsWith: "@test.groceriq.local" } } });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
  if (demoUserId) await prisma.user.deleteMany({ where: { id: demoUserId } });
  await prisma.$disconnect();
});

describe("health", () => {
  it("reports the API and database as up", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", db: "up" });
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.error).toBe("Not found");
  });
});

describe("auth", () => {
  it("registers a user and returns a token", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: emailA, password, name: "Alice" });

    expect(res.status).toBe(201);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user.email).toBe(emailA);
    expect(res.body.user.passwordHash).toBeUndefined();
    tokenA = res.body.token;
  });

  it("rejects a duplicate email", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: emailA, password });
    expect(res.status).toBe(409);
  });

  it("rejects a too-short password with field details", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ email: `x-${run}@test.groceriq.local`, password: "abc" });

    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe("password");
  });

  it("registers a second user", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: emailB, password });
    expect(res.status).toBe(201);
    tokenB = res.body.token;
  });

  it("rejects a wrong password with a generic message", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: emailA, password: "wrongpass" });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid email or password");
  });

  it("logs in with the right password, ignoring email case", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: emailA.toUpperCase(), password });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
  });

  it("protects /me", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect(
      (await request(app).get("/api/auth/me").set(as(`${tokenA}tampered`))).status
    ).toBe(401);
  });

  it("returns the current user", async () => {
    const res = await request(app).get("/api/auth/me").set(as(tokenA));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(emailA);
    expect(res.body.user.preferences.onboardingDone).toBe(false);
  });
});

describe("pantry", () => {
  let milkId = "";
  let riceId = "";

  it("requires a login", async () => {
    expect((await request(app).get("/api/pantry")).status).toBe(401);
  });

  it("rejects invalid input", async () => {
    const res = await request(app)
      .post("/api/pantry")
      .set(as(tokenA))
      .send({ name: "Milk", quantity: 0 });

    expect(res.status).toBe(400);
  });

  it("adds an item and computes its expiry status", async () => {
    const res = await request(app)
      .post("/api/pantry")
      .set(as(tokenA))
      .send({
        name: "Milk",
        category: "DAIRY",
        quantity: 1,
        unit: "litre",
        price: 1.2,
        expiryDate: new Date(Date.now() + 2 * DAY).toISOString(),
      });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe("expiring");
    expect(res.body.daysLeft).toBe(2);
    milkId = res.body.id;
  });

  it("applies defaults for optional fields", async () => {
    const res = await request(app).post("/api/pantry").set(as(tokenA)).send({ name: "Rice" });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      category: "OTHER",
      quantity: 1,
      unit: "pcs",
      status: "none",
    });
    riceId = res.body.id;
  });

  it("lists items with the soonest expiry first and no-expiry items last", async () => {
    const res = await request(app).get("/api/pantry").set(as(tokenA));

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items[0].name).toBe("Milk");
    expect(res.body.items[1].name).toBe("Rice");
  });

  it("searches case-insensitively", async () => {
    const res = await request(app).get("/api/pantry?search=MIL").set(as(tokenA));
    expect(res.body.items.map((i: { name: string }) => i.name)).toEqual(["Milk"]);
  });

  it("lists only items expiring soon", async () => {
    const res = await request(app).get("/api/pantry/expiring?days=7").set(as(tokenA));
    expect(res.body.items.map((i: { name: string }) => i.name)).toEqual(["Milk"]);
  });

  it("edits one field without resetting others", async () => {
    const res = await request(app)
      .patch(`/api/pantry/${milkId}`)
      .set(as(tokenA))
      .send({ quantity: 3 });

    expect(res.status).toBe(200);
    expect(res.body.quantity).toBe(3);
    expect(res.body.category).toBe("DAIRY");
  });

  it("hides one user's items from another user", async () => {
    const list = await request(app).get("/api/pantry").set(as(tokenB));
    expect(list.body.total).toBe(0);

    const edit = await request(app)
      .patch(`/api/pantry/${milkId}`)
      .set(as(tokenB))
      .send({ quantity: 99 });
    expect(edit.status).toBe(404);

    const consume = await request(app)
      .post(`/api/pantry/${milkId}/consume`)
      .set(as(tokenB))
      .send({ outcome: "USED" });
    expect(consume.status).toBe(404);

    const del = await request(app).delete(`/api/pantry/${milkId}`).set(as(tokenB));
    expect(del.status).toBe(404);
  });

  it("marks an item as wasted and removes it from the pantry", async () => {
    const res = await request(app)
      .post(`/api/pantry/${milkId}/consume`)
      .set(as(tokenA))
      .send({ outcome: "WASTED" });
    expect(res.status).toBe(200);

    const list = await request(app).get("/api/pantry").set(as(tokenA));
    expect(list.body.total).toBe(1);

    const again = await request(app)
      .post(`/api/pantry/${milkId}/consume`)
      .set(as(tokenA))
      .send({ outcome: "USED" });
    expect(again.status).toBe(404);
  });

  it("deletes an item", async () => {
    const del = await request(app).delete(`/api/pantry/${riceId}`).set(as(tokenA));
    expect(del.status).toBe(204);

    const list = await request(app).get("/api/pantry").set(as(tokenA));
    expect(list.body.total).toBe(0);
  });
});

describe("preferences and budget", () => {
  it("saves preferences and normalises allergies to lowercase", async () => {
    const res = await request(app)
      .put("/api/preferences")
      .set(as(tokenA))
      .send({ allergies: ["Peanut"], spiceLevel: 4, onboardingDone: true });

    expect(res.status).toBe(200);
    expect(res.body.allergies).toEqual(["peanut"]);
    expect(res.body.spiceLevel).toBe(4);
  });

  it("rejects an empty update and an out-of-range value", async () => {
    expect((await request(app).put("/api/preferences").set(as(tokenA)).send({})).status).toBe(400);
    expect(
      (await request(app).put("/api/preferences").set(as(tokenA)).send({ spiceLevel: 9 })).status
    ).toBe(400);
  });

  it("flags onboarding as done on the user", async () => {
    const res = await request(app).get("/api/auth/me").set(as(tokenA));
    expect(res.body.user.preferences.onboardingDone).toBe(true);
  });

  it("sets and reads the monthly budget", async () => {
    const put = await request(app).put("/api/budget").set(as(tokenA)).send({ amount: 5000 });
    expect(put.status).toBe(200);
    expect(put.body.month).toMatch(/^\d{4}-\d{2}$/);

    const get = await request(app).get("/api/budget").set(as(tokenA));
    expect(get.body.amount).toBe(5000);
  });

  it("rejects a negative budget", async () => {
    const res = await request(app).put("/api/budget").set(as(tokenA)).send({ amount: -5 });
    expect(res.status).toBe(400);
  });
});

describe("meal suggestions (AI mocked)", () => {
  beforeAll(async () => {
    await request(app)
      .post("/api/pantry")
      .set(as(tokenA))
      .send({ name: "Spinach", category: "PRODUCE", quantity: 250, unit: "g" });
  });

  beforeEach(() => {
    mockedGenerate.mockReset();
  });

  it("asks the user to add items first when the pantry is empty", async () => {
    const res = await request(app).post("/api/meals/suggest").set(as(tokenB)).send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Add some pantry items first");
    expect(mockedGenerate).not.toHaveBeenCalled();
  });

  it("returns meals with a server-calculated extra cost", async () => {
    mockedGenerate.mockResolvedValueOnce({ meals: [goodMeal()] });

    const res = await request(app).post("/api/meals/suggest").set(as(tokenA)).send({});

    expect(res.status).toBe(200);
    expect(res.body.meals).toHaveLength(1);
    expect(res.body.meals[0].extraCost).toBe(15.5);
    expect(res.body.filteredOut).toBe(0);
  });

  it("removes meals containing the user's allergen, even if the AI included them", async () => {
    mockedGenerate.mockResolvedValueOnce({
      meals: [
        goodMeal(),
        goodMeal({
          title: "Satay",
          missingIngredients: [{ name: "Peanut sauce", quantity: "50 ml", estimatedPrice: 20 }],
        }),
      ],
    });

    const res = await request(app).post("/api/meals/suggest").set(as(tokenA)).send({});

    expect(res.body.meals.map((m: { title: string }) => m.title)).toEqual(["Spinach Curry"]);
    expect(res.body.filteredOut).toBe(1);
  });

  it("removes meals above the extra-cost limit", async () => {
    mockedGenerate.mockResolvedValueOnce({ meals: [goodMeal()] });

    const res = await request(app)
      .post("/api/meals/suggest")
      .set(as(tokenA))
      .send({ maxExtraCost: 10 });

    expect(res.body.meals).toHaveLength(0);
    expect(res.body.filteredOut).toBe(1);
  });

  it("retries once when the AI returns malformed output", async () => {
    mockedGenerate
      .mockResolvedValueOnce({ nonsense: true })
      .mockResolvedValueOnce({ meals: [goodMeal()] });

    const res = await request(app).post("/api/meals/suggest").set(as(tokenA)).send({});

    expect(res.status).toBe(200);
    expect(mockedGenerate).toHaveBeenCalledTimes(2);
  });

  it("returns a clear error when the AI keeps failing validation", async () => {
    mockedGenerate.mockResolvedValue({ nonsense: true });

    const res = await request(app).post("/api/meals/suggest").set(as(tokenA)).send({});

    expect(res.status).toBe(502);
    expect(res.body.error).toBe("AI returned an unusable response, please try again");
  });

  it("passes through errors from the AI client", async () => {
    mockedGenerate.mockRejectedValueOnce(new AppError(503, "AI is busy right now"));

    const res = await request(app).post("/api/meals/suggest").set(as(tokenA)).send({});

    expect(res.status).toBe(503);
    expect(res.body.error).toBe("AI is busy right now");
  });

  it("requires a login", async () => {
    expect((await request(app).post("/api/meals/suggest").send({})).status).toBe(401);
  });
});

describe("saved meals and shopping lists", () => {
  let mealOneId = "";
  let mealTwoId = "";
  let listId = "";
  let creamItemId = "";

  it("rejects an invalid meal", async () => {
    const res = await request(app)
      .post("/api/saved-meals")
      .set(as(tokenA))
      .send({ title: "No steps" });

    expect(res.status).toBe(400);
  });

  it("saves two meals", async () => {
    const one = await request(app).post("/api/saved-meals").set(as(tokenA)).send(goodMeal());
    const two = await request(app)
      .post("/api/saved-meals")
      .set(as(tokenA))
      .send(
        goodMeal({
          title: "Second dish",
          missingIngredients: [{ name: "cream", quantity: "50 ml", estimatedPrice: 5 }],
        })
      );

    expect(one.status).toBe(201);
    expect(two.status).toBe(201);
    mealOneId = one.body.id;
    mealTwoId = two.body.id;
  });

  it("merges missing ingredients from several meals into one list", async () => {
    const res = await request(app)
      .post("/api/shopping-lists/from-meals")
      .set(as(tokenA))
      .send({ mealIds: [mealOneId, mealTwoId], title: "Test list" });

    expect(res.status).toBe(201);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.estimatedTotal).toBe(20.5);

    const cream = res.body.items.find((i: { name: string }) => i.name.toLowerCase() === "cream");
    expect(cream).toMatchObject({ quantity: 150, unit: "ml", estimatedPrice: 15 });

    listId = res.body.id;
    creamItemId = cream.id;
  });

  it("keeps lists and meals private to their owner", async () => {
    expect((await request(app).get(`/api/shopping-lists/${listId}`).set(as(tokenB))).status).toBe(
      404
    );

    const toggle = await request(app)
      .patch(`/api/shopping-lists/items/${creamItemId}`)
      .set(as(tokenB))
      .send({ checked: true });
    expect(toggle.status).toBe(404);

    const steal = await request(app)
      .post("/api/shopping-lists/from-meals")
      .set(as(tokenB))
      .send({ mealIds: [mealOneId] });
    expect(steal.status).toBe(404);
  });

  it("refuses to receive when nothing is ticked", async () => {
    const res = await request(app).post(`/api/shopping-lists/${listId}/receive`).set(as(tokenA));
    expect(res.status).toBe(400);
  });

  it("moves ticked items into the pantry with a guessed category", async () => {
    const tick = await request(app)
      .patch(`/api/shopping-lists/items/${creamItemId}`)
      .set(as(tokenA))
      .send({ checked: true });
    expect(tick.status).toBe(200);
    expect(tick.body.checked).toBe(true);

    const receive = await request(app)
      .post(`/api/shopping-lists/${listId}/receive`)
      .set(as(tokenA));
    expect(receive.status).toBe(200);
    expect(receive.body).toEqual({ added: 1, listDeleted: false });

    const pantry = await request(app).get("/api/pantry?search=cream").set(as(tokenA));
    expect(pantry.body.items[0]).toMatchObject({ category: "DAIRY", quantity: 150, unit: "ml" });

    const list = await request(app).get(`/api/shopping-lists/${listId}`).set(as(tokenA));
    expect(list.body.items).toHaveLength(1);
  });

  it("deletes a list", async () => {
    expect((await request(app).delete(`/api/shopping-lists/${listId}`).set(as(tokenA))).status).toBe(
      204
    );
    expect((await request(app).get(`/api/shopping-lists/${listId}`).set(as(tokenA))).status).toBe(
      404
    );
  });
});

describe("insights", () => {
  it("summarises spending, budget and waste", async () => {
    const res = await request(app).get("/api/insights").set(as(tokenA));

    expect(res.status).toBe(200);
    expect(res.body.monthly).toHaveLength(6);
    expect(res.body.budget).toBe(5000);
    expect(res.body.spent).toBeGreaterThan(0);
    expect(res.body.waste.wasted).toBe(1);
    expect(res.body.waste.rate).toBe(100);
  });

  it("requires a login", async () => {
    expect((await request(app).get("/api/insights")).status).toBe(401);
  });
});

describe("demo account", () => {
  it("creates a seeded, isolated demo user", async () => {
    const res = await request(app).post("/api/auth/demo");

    expect(res.status).toBe(201);
    expect(res.body.user.name).toBe("Guest");
    demoUserId = res.body.user.id;
    const token = res.body.token as string;

    const me = await request(app).get("/api/auth/me").set(as(token));
    expect(me.body.user.isDemo).toBe(true);
    expect(me.body.user.preferences.onboardingDone).toBe(true);

    const pantry = await request(app).get("/api/pantry?limit=50").set(as(token));
    expect(pantry.body.total).toBeGreaterThanOrEqual(10);

    const insights = await request(app).get("/api/insights").set(as(token));
    expect(insights.body.waste.wasted).toBe(2);
    expect(insights.body.waste.used).toBeGreaterThanOrEqual(6);
    expect(insights.body.monthly.some((m: { spent: number }) => m.spent > 0)).toBe(true);

    // The demo user's data is separate from user A's
    const mine = await request(app).get("/api/pantry").set(as(tokenA));
    expect(mine.body.items.some((i: { name: string }) => i.name === "Bell peppers")).toBe(false);
  }, 30_000);
});