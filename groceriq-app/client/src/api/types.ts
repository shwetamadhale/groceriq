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