import { describe, expect, it } from "vitest";
import {
  mergeMissingIngredients,
  parseQuantity,
} from "../src/modules/shopping/shopping.utils";

const meal = (missing: { name: string; quantity: string; estimatedPrice: number }[]) => ({
  title: "Test meal",
  description: "A test",
  cuisine: "indian",
  prepMinutes: 10,
  servings: 2,
  usesFromPantry: [],
  missingIngredients: missing,
  steps: ["Cook"],
});

describe("parseQuantity", () => {
  it("splits a number from its unit", () => {
    expect(parseQuantity("2 tbsp")).toEqual({ quantity: 2, unit: "tbsp" });
  });

  it("handles decimals", () => {
    expect(parseQuantity("1.5 kg")).toEqual({ quantity: 1.5, unit: "kg" });
  });

  it("handles fractions", () => {
    expect(parseQuantity("1/2 cup")).toEqual({ quantity: 0.5, unit: "cup" });
  });

  it("defaults the unit to pcs when there is none", () => {
    expect(parseQuantity("3")).toEqual({ quantity: 3, unit: "pcs" });
  });

  it("falls back gracefully when there is no number", () => {
    expect(parseQuantity("a pinch")).toEqual({ quantity: 1, unit: "a pinch" });
  });

  it("does not divide by zero", () => {
    expect(parseQuantity("1/0 cup")).toEqual({ quantity: 1, unit: "cup" });
  });

  it("trims whitespace", () => {
    expect(parseQuantity("  4 g  ")).toEqual({ quantity: 4, unit: "g" });
  });
});

describe("mergeMissingIngredients", () => {
  it("adds the same ingredient and unit across meals, ignoring case", () => {
    const result = mergeMissingIngredients([
      meal([{ name: "Cream", quantity: "100 ml", estimatedPrice: 10 }]),
      meal([{ name: "cream", quantity: "50 ml", estimatedPrice: 5 }]),
    ]);

    expect(result).toEqual([{ name: "Cream", quantity: 150, unit: "ml", estimatedPrice: 15 }]);
  });

  it("keeps different units as separate lines", () => {
    const result = mergeMissingIngredients([
      meal([
        { name: "Salt", quantity: "1 tbsp", estimatedPrice: 1 },
        { name: "Salt", quantity: "1 tsp", estimatedPrice: 1 },
      ]),
    ]);

    expect(result).toHaveLength(2);
  });

  it("skips content that is not a valid meal", () => {
    const result = mergeMissingIngredients([
      { junk: true },
      meal([{ name: "Ginger", quantity: "1 pc", estimatedPrice: 5 }]),
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("Ginger");
  });

  it("rounds money to 2 decimals", () => {
    const result = mergeMissingIngredients([
      meal([{ name: "Mint", quantity: "1 bunch", estimatedPrice: 0.1 }]),
      meal([{ name: "Mint", quantity: "1 bunch", estimatedPrice: 0.2 }]),
    ]);

    expect(result[0].estimatedPrice).toBe(0.3);
  });
});