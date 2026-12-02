import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ExpiryBadge from "./ExpiryBadge";

describe("ExpiryBadge", () => {
  it("says how long ago an item expired", () => {
    render(<ExpiryBadge status="expired" daysLeft={-2} />);
    expect(screen.getByText("Expired 2 days ago")).toBeInTheDocument();
  });

  it("uses the singular for one day", () => {
    render(<ExpiryBadge status="expiring" daysLeft={1} />);
    expect(screen.getByText("1 day left")).toBeInTheDocument();
  });

  it("says when an item expires today", () => {
    render(<ExpiryBadge status="expiring" daysLeft={0} />);
    expect(screen.getByText("Expires today")).toBeInTheDocument();
  });

  it("shows days left for fresh items", () => {
    render(<ExpiryBadge status="fresh" daysLeft={10} />);
    expect(screen.getByText("10 days left")).toBeInTheDocument();
  });

  it("handles items without an expiry date", () => {
    render(<ExpiryBadge status="none" daysLeft={null} />);
    expect(screen.getByText("No expiry date")).toBeInTheDocument();
  });

  it("uses a status-specific style so the colour matches the meaning", () => {
    render(<ExpiryBadge status="expired" daysLeft={-1} />);
    expect(screen.getByText("Expired 1 day ago")).toHaveClass("badge-expired");
  });
});