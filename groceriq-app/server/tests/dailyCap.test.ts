import { afterEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { dailyCap } from "../src/middleware/dailyCap";
import { AppError } from "../src/lib/errors";

const req = {} as Request;
const res = {} as Response;

afterEach(() => {
  vi.useRealTimers();
});

describe("dailyCap", () => {
  it("lets requests through until the limit, then rejects with 503", () => {
    const cap = dailyCap(2);
    const next = vi.fn();

    cap(req, res, next);
    cap(req, res, next);
    expect(next).toHaveBeenNthCalledWith(1);
    expect(next).toHaveBeenNthCalledWith(2);

    cap(req, res, next);
    const error = next.mock.calls[2][0];
    expect(error).toBeInstanceOf(AppError);
    expect(error.statusCode).toBe(503);
  });

  it("starts counting again on a new day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T10:00:00Z"));

    const cap = dailyCap(1);
    const next = vi.fn();

    cap(req, res, next);
    cap(req, res, next);
    expect(next.mock.calls[1][0]).toBeInstanceOf(AppError);

    vi.setSystemTime(new Date("2026-12-02T00:00:01Z"));
    cap(req, res, next);
    expect(next.mock.calls[2]).toEqual([]);
  });
});