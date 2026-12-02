export function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

const amountFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatAmount(value: number): string {
  return amountFormat.format(value);
}



// "2026-12" -> "Dec"
export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    timeZone: "UTC",
  });
}