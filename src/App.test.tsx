import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { dayKey } from "./lib/dates";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("App in a plain browser", () => {
  it("counts in tens, undoes, and remembers the day", async () => {
    render(<App />);
    const add = screen.getByRole("button", { name: "+10" });
    const undo = screen.getByRole("button", { name: "Undo last 10" });
    expect(undo).toHaveProperty("disabled", true);

    fireEvent.click(add);
    fireEvent.click(add);
    expect(screen.getByText("2 sets of 10")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Progress drawing, frame 3 of 7" })).toBeTruthy();

    fireEvent.click(undo);
    expect(screen.getByText("1 set of 10")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("squat-log-v1") ?? "{}")).toEqual({ [dayKey(new Date())]: 10 });

    expect(await screen.findByText(/kept in this browser only/)).toBeTruthy();
  });

  it("times the rest between sets", () => {
    render(<App />);
    expect(screen.getByText("No sets timed yet")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "+10" }));
    expect(screen.getByText("Last set just now")).toBeTruthy();
    expect(Number(localStorage.getItem("squat-last-set-v1"))).toBeGreaterThan(0);
  });

  it("imports a backup file into browser storage", async () => {
    const { container } = render(<App />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]');
    const file = new File([JSON.stringify({ "2026-11-30": 40 })], "squats.json", { type: "application/json" });
    fireEvent.change(input!, { target: { files: [file] } });
    expect(await screen.findByText("Imported: 1 day updated.")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("squat-log-v1") ?? "{}")).toEqual({ "2026-11-30": 40 });
  });

  it("shows earlier days on the calendar", () => {
    const today = new Date();
    const first = dayKey(new Date(today.getFullYear(), today.getMonth(), 1));
    localStorage.setItem("squat-log-v1", JSON.stringify({ [first]: 50 }));
    render(<App />);
    expect(screen.getByText(/squats across 1 day/)).toBeTruthy();
  });

  it("edits a past day from the calendar, with revert", () => {
    const today = new Date();
    const first = dayKey(new Date(today.getFullYear(), today.getMonth(), 1));
    localStorage.setItem("squat-log-v1", JSON.stringify({ [first]: 50 }));
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /1: 50 squats/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add 10" }));
    expect(screen.getByText("60 squats")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("squat-log-v1") ?? "{}")[first]).toBe(60);

    const exact = screen.getByLabelText("Exact count, applies as you type");
    fireEvent.change(exact, { target: { value: "4.5" } });
    expect(screen.getByText("Whole numbers only")).toBeTruthy();
    fireEvent.change(exact, { target: { value: "43" } });
    expect(screen.getByText("43 squats")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Revert to 50" }));
    expect(screen.getByText("50 squats")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem("squat-log-v1") ?? "{}")[first]).toBe(50);

    fireEvent.click(screen.getByRole("button", { name: "Close day editor" }));
    expect(screen.getByText("Tap a past day to edit its count")).toBeTruthy();
  });
});
