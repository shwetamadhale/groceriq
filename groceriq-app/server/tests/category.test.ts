import { describe, expect, it } from "vitest";
import { guessCategory } from "../src/lib/category";

describe("guessCategory", () => {
  it.each([
    ["Tomatoes", "PRODUCE"],
    ["Onions", "PRODUCE"],
    ["Paneer", "DAIRY"],
    ["Milk", "DAIRY"],
    ["Chicken breast", "MEAT"],
    ["Basmati rice", "PANTRY"],
    ["Olive oil", "PANTRY"],
    ["Spices", "PANTRY"],
    ["Garlic ginger paste", "PANTRY"],
    ["Mango juice", "BEVERAGES"],
    ["Frozen peas", "FROZEN"],
    ["Ice cream", "FROZEN"],
    ["Eggplant", "PRODUCE"],
    ["Something unusual", "OTHER"],
  ])("%s -> %s", (name, expected) => {
    expect(guessCategory(name)).toBe(expected);
  });
});