import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withExpiry } from "../src/lib/expiry";

const DAY = 24 * 60 * 60 * 1000;

// Freeze the clock so "days left" is predictable
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const inDays = (days: number) => ({ expiryDate: new Date(Date.now() + days * DAY) });

describe("withExpiry", () => {
  it("marks items without a date as none", () => {
    expect(withExpiry({ expiryDate: null })).toMatchObject({ status: "none", daysLeft: null });
  });

  it("marks far-off items as fresh", () => {
    expect(withExpiry(inDays(10))).toMatchObject({ status: "fresh", daysLeft: 10 });
  });

  it("treats 3 days as expiring and 4 days as fresh", () => {
    expect(withExpiry(inDays(3)).status).toBe("expiring");
    expect(withExpiry(inDays(4)).status).toBe("fresh");
  });

  it("treats an item expiring right now as expiring with 0 days left", () => {
    expect(withExpiry(inDays(0))).toMatchObject({ status: "expiring", daysLeft: 0 });
  });

  it("marks past dates as expired", () => {
    expect(withExpiry(inDays(-1))).toMatchObject({ status: "expired", daysLeft: -1 });
  });

  it("keeps the original fields", () => {
    expect(withExpiry({ name: "Milk", expiryDate: null }).name).toBe("Milk");
  });
});