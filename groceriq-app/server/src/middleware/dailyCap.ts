import type { RequestHandler } from "express";
import { AppError } from "../lib/errors";

// A global limit shared by everyone, counted per UTC day and kept in memory.
// It resets when the server restarts, which is fine for a free-tier demo.
export function dailyCap(limit: number): RequestHandler {
  let day = "";
  let count = 0;

  return (_req, _res, next) => {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) {
      day = today;
      count = 0;
    }
    if (count >= limit) {
      next(new AppError(503, "The demo's daily AI budget is used up. Please try again tomorrow."));
      return;
    }
    count++;
    next();
  };
}