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
});
