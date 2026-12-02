import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { AuthContext, type AuthState } from "../auth/context";
import Login from "./Login";

function setup(login: AuthState["login"]) {
  const value: AuthState = {
    user: null,
    loading: false,
    login,
    register: vi.fn(),
    demo: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
  };

  render(
    <MemoryRouter>
      <AuthContext.Provider value={value}>
        <Login />
      </AuthContext.Provider>
    </MemoryRouter>
  );

  return userEvent.setup();
}

describe("Login page", () => {
  it("submits the typed email and password", async () => {
    const login = vi.fn<AuthState["login"]>().mockResolvedValue(undefined);
    const user = setup(login);

    await user.type(screen.getByLabelText("Email"), "chef@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(login).toHaveBeenCalledWith("chef@example.com", "secret123");
  });

  it("shows the server's error message when login fails", async () => {
    const login = vi
      .fn<AuthState["login"]>()
      .mockRejectedValue(new ApiError(401, "Invalid email or password"));
    const user = setup(login);

    await user.type(screen.getByLabelText("Email"), "chef@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
    // the button is usable again so the user can retry
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("links to registration", () => {
    setup(vi.fn<AuthState["login"]>());
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/register"
    );
  });
});