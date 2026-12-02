import type { ExpiryStatus } from "../api/types";

type Props = { status: ExpiryStatus; daysLeft: number | null };

function label(status: ExpiryStatus, daysLeft: number | null): string {
  if (status === "none" || daysLeft === null) return "No expiry date";
  if (status === "expired") {
    return `Expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} ago`;
  }
  if (daysLeft === 0) return "Expires today";
  return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
}

export default function ExpiryBadge({ status, daysLeft }: Props) {
  return <span className={`badge badge-${status}`}>{label(status, daysLeft)}</span>;
}