import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import HeatRating from "./HeatRating";

describe("HeatRating", () => {
  it("marks the current value as checked", () => {
    render(<HeatRating value={3} onChange={vi.fn()} />);
    expect(screen.getByRole("radio", { name: "3 out of 5" })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    expect(screen.getByRole("radio", { name: "4 out of 5" })).toHaveAttribute(
      "aria-checked",
      "false"
    );
  });

  it("reports the clicked value", async () => {
    const onChange = vi.fn();
    render(<HeatRating value={3} onChange={onChange} />);
    await userEvent.setup().click(screen.getByRole("radio", { name: "5 out of 5" }));
    expect(onChange).toHaveBeenCalledWith(5);
  });
});