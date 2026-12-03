import { describe, expect, it } from "vitest";
import { restState, sinceLabel } from "./rest";

describe("restState", () => {
  it("counts whole minutes and flags when the reminder is due", () => {
    const t0 = 1_000_000;
    expect(restState(null, t0, 30)).toEqual({ minutes: null, due: false, label: "" });
    expect(restState(t0, t0 + 29 * 60000, 30).due).toBe(false);
    expect(restState(t0, t0 + 30 * 60000, 30)).toMatchObject({ minutes: 30, due: true });
    expect(restState(t0, t0 + 90 * 60000, 0).due).toBe(false);
    expect(restState(t0, t0 - 5000, 30).minutes).toBe(0);
  });
});

describe("sinceLabel", () => {
  it("formats minutes and hours", () => {
    expect(sinceLabel(0)).toBe("just now");
    expect(sinceLabel(5)).toBe("5 min ago");
    expect(sinceLabel(60)).toBe("1 h ago");
    expect(sinceLabel(95)).toBe("1 h 35 min ago");
  });
});
