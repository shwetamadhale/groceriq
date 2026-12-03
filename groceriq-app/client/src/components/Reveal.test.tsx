import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Reveal from "./Reveal";

type Callback = (entries: { isIntersecting: boolean }[]) => void;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Reveal", () => {
  it("shows its content straight away when IntersectionObserver is unavailable", () => {
    vi.stubGlobal("IntersectionObserver", undefined);

    render(<Reveal>Hello</Reveal>);

    expect(screen.getByText("Hello")).toHaveClass("visible");
  });

  it("reveals the content once it scrolls into view", () => {
    let trigger: Callback = () => {};
    const disconnectSpy = vi.fn();

    class FakeObserver {
      constructor(callback: Callback) {
        trigger = callback;
      }
      observe() {}
      disconnect = disconnectSpy;
    }
    vi.stubGlobal("IntersectionObserver", FakeObserver);

    render(<Reveal>Hello</Reveal>);
    expect(screen.getByText("Hello")).not.toHaveClass("visible");

    act(() => trigger([{ isIntersecting: true }]));

    expect(screen.getByText("Hello")).toHaveClass("visible");
    expect(disconnectSpy).toHaveBeenCalled();
  });
});