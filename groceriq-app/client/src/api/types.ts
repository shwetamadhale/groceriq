export const CATEGORIES = [
  "PRODUCE",
  "DAIRY",
  "MEAT",
  "PANTRY",
  "FROZEN",
  "BEVERAGES",
  "SNACKS",
  "OTHER",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type ExpiryStatus = "none" | "fresh" | "expiring" | "expired";

export type PantryItem = {
  id: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  price: string | null; // the database stores money as Decimal, which JSON sends as text
  expiryDate: string | null;
  createdAt: string;
  daysLeft: number | null;
  status: ExpiryStatus;
};

export type PantryList = {
  items: PantryItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};




export type Ingredient = { name: string; quantity: string };

export type Meal = {
  title: string;
  description: string;
  cuisine: string;
  prepMinutes: number;
  servings: number;
  usesFromPantry: Ingredient[];
  missingIngredients: (Ingredient & { estimatedPrice: number })[];
  steps: string[];
  extraCost?: number;
};

export type SuggestResult = {
  meals: Meal[];
  filteredOut: number;
  generatedAt: string;
};

export type SavedMeal = {
  id: string;
  title: string;
  content: Meal;
  createdAt: string;
};

export type ShoppingListItem = {
  id: string;
  listId: string;
  name: string;
  quantity: number;
  unit: string;
  estimatedPrice: number | null;
  checked: boolean;
};

export type ShoppingList = {
  id: string;
  title: string;
  createdAt: string;
  items: ShoppingListItem[];
  estimatedTotal: number;
};



export type InsightsData = {
  month: string;
  budget: number | null;
  spent: number;
  remaining: number | null;
  monthly: { month: string; spent: number; budget: number | null }[];
  byCategory: { category: string; amount: number }[];
  waste: {
    used: number;
    wasted: number;
    usedValue: number;
    wastedValue: number;
    rate: number | null;
  };
  pantry: { active: number; expiringSoon: number };
};