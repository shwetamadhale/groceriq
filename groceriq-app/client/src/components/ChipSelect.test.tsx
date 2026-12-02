import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ChipSelect from "./ChipSelect";

function setup(selected: string[]) {
  const onChange = vi.fn();
  render(
    <ChipSelect
      label="Cuisines"
      options={["indian", "italian"]}
      selected={selected}
      onChange={onChange}
    />
  );
  return { onChange, user: userEvent.setup() };
}

describe("ChipSelect", () => {
  it("shows which options are selected to assistive technology", () => {
    setup(["indian"]);
    expect(screen.getByRole("button", { name: "indian" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "italian" })).toHaveAttribute(
      "aria-pressed",
      "false"
    );
  });

  it("adds an option when it is clicked", async () => {
    const { onChange, user } = setup(["indian"]);
    await user.click(screen.getByRole("button", { name: "italian" }));
    expect(onChange).toHaveBeenCalledWith(["indian", "italian"]);
  });

  it("removes an option when a selected one is clicked", async () => {
    const { onChange, user } = setup(["indian"]);
    await user.click(screen.getByRole("button", { name: "indian" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("works from the keyboard", async () => {
    const { onChange, user } = setup([]);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith(["indian"]);
  });
});