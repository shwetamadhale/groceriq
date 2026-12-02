export function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

const amountFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatAmount(value: number): string {
  return amountFormat.format(value);
}