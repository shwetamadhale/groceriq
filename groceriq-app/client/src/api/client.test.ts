import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, describeError, tokenStore } from "./client";

function fakeResponse(status: number, body?: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("api client", () => {
  it("sends the saved token as a bearer header", async () => {
    tokenStore.set("abc");
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    await api("/pantry");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/pantry"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer abc" }),
      })
    );
  });

  it("returns nothing for a 204 response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(fakeResponse(204)));
    await expect(api("/pantry/1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("clears the token and announces expiry on a 401", async () => {
    tokenStore.set("abc");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(fakeResponse(401, { error: "Invalid or expired token" }))
    );
    const onExpired = vi.fn();
    window.addEventListener("auth:expired", onExpired);

    await expect(api("/auth/me")).rejects.toMatchObject({ status: 401 });

    expect(tokenStore.get()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
    window.removeEventListener("auth:expired", onExpired);
  });

  it("turns a network failure into a readable error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(api("/pantry")).rejects.toMatchObject({
      status: 0,
      message: "Could not reach the server",
    });
  });
});

describe("describeError", () => {
  it("joins field errors from the server", () => {
    const err = new ApiError(400, "Validation failed", [
      { field: "password", message: "Too short" },
      { field: "email", message: "Invalid email" },
    ]);
    expect(describeError(err)).toBe("password: Too short. email: Invalid email");
  });

  it("uses the message of a plain API error", () => {
    expect(describeError(new ApiError(404, "Item not found"))).toBe("Item not found");
  });

  it("has a fallback for unknown errors", () => {
    expect(describeError(new Error("boom"))).toBe("Something went wrong");
  });
});