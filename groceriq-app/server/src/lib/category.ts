import type { Category } from "@prisma/client";

// Checked in order, so more specific groups come first
// ("garlic ginger paste" is a pantry item even though it contains garlic)
const RULES: [Category, string[]][] = [
  ["FROZEN", ["frozen", "ice"]],
  ["BEVERAGES", ["juice", "tea", "coffee", "soda", "water", "beer", "wine"]],
  [
    "PANTRY",
    ["rice", "flour", "oil", "salt", "sugar", "spice", "masala", "pasta", "lentil", "dal",
     "bean", "sauce", "paste", "vinegar", "noodle", "bread", "oat", "cereal", "stock",
     "broth", "peanut", "honey", "jam", "ketchup", "mustard", "cumin", "turmeric"],
  ],
  [
    "DAIRY",
    ["milk", "cheese", "paneer", "yogurt", "yoghurt", "curd", "butter", "cream", "ghee",
     "egg", "parmesan", "mozzarella", "cheddar"],
  ],
  [
    "MEAT",
    ["chicken", "beef", "pork", "lamb", "mutton", "fish", "salmon", "tuna", "shrimp",
     "prawn", "turkey", "sausage", "bacon", "ham"],
  ],
  [
    "PRODUCE",
    ["tomato", "onion", "potato", "spinach", "carrot", "apple", "banana", "lemon", "lime",
     "garlic", "ginger", "chili", "chilli", "cilantro", "coriander", "mint", "lettuce",
     "cucumber", "mushroom", "broccoli", "cabbage", "cauliflower", "eggplant", "aubergine",
     "capsicum", "bell", "basil", "parsley", "avocado", "orange", "grape", "mango", "berry",
     "herb", "vegetable", "fruit", "pea", "corn"],
  ],
  ["SNACKS", ["chip", "cookie", "biscuit", "chocolate", "cracker", "popcorn", "snack"]],
];

export function guessCategory(name: string): Category {
  const tokens = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .flatMap((t) => [t, t.replace(/s$/, ""), t.replace(/es$/, "")]); // "tomatoes" -> "tomato", "spices" -> "spice"
    
  for (const [category, keywords] of RULES) {
    if (tokens.some((t) => keywords.includes(t))) return category;
  }
  return "OTHER";
}