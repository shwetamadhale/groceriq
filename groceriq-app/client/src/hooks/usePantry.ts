import { useCallback, useEffect, useState } from "react";
import { api, describeError } from "../api/client";
import type { Category, PantryItem, PantryList } from "../api/types";

export type SortKey = "expiry" | "newest" | "name";

export type Filters = {
  search: string;
  category: Category | "";
  sort: SortKey;
  page: number;
};

export const PAGE_SIZE = 12;

type Result = { key: string; data?: PantryList; error?: string };

export function usePantry(filters: Filters) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  const params = new URLSearchParams({
    sort: filters.sort,
    page: String(filters.page),
    limit: String(PAGE_SIZE),
  });
  if (filters.search) params.set("search", filters.search);
  if (filters.category) params.set("category", filters.category);

  const path = `/pantry?${params.toString()}`;
  const key = `${path}#${version}`;

  useEffect(() => {
    let cancelled = false;

    api<PantryList>(path)
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((err) => {
        if (!cancelled) setResult({ key, error: describeError(err) });
      });

    // If the filters change before this response arrives, ignore it
    return () => {
      cancelled = true;
    };
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return {
    data: result?.data ?? null,
    error: result?.error ?? null,
    loading: result?.key !== key,
    version,
    reload,
  };
}

// Items that are expired or expire within 3 days
export function useExpiring(version: number) {
  const [items, setItems] = useState<PantryItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    api<{ items: PantryItem[] }>("/pantry/expiring?days=3")
      .then((data) => {
        if (!cancelled) setItems(data.items);
      })
      .catch(() => {
        /* the banner is optional, so ignore failures */
      });

    return () => {
      cancelled = true;
    };
  }, [version]);

  return items;
}