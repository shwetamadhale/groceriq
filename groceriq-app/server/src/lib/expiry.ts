const DAY_MS = 24 * 60 * 60 * 1000;

export type ExpiryStatus = "none" | "fresh" | "expiring" | "expired";

export function withExpiry<T extends { expiryDate: Date | null }>(item: T) {
  if (!item.expiryDate) {
    return { ...item, daysLeft: null, status: "none" as ExpiryStatus };
  }

  const daysLeft = Math.ceil((item.expiryDate.getTime() - Date.now()) / DAY_MS);

  let status: ExpiryStatus = "fresh";
  if (daysLeft < 0) status = "expired";
  else if (daysLeft <= 3) status = "expiring";

  return { ...item, daysLeft, status };
}