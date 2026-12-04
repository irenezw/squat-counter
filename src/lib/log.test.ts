import { describe, expect, it } from "vitest";
import { playBounce, renderBounce } from "./bounce";
import {
  addToDay,
  cleanLog,
  diffDays,
  frameIndex,
  maxMerge,
  mergeLogs,
  monthView,
  parseImport,
  parseLogFile,
  serializeExport,
  serializeLogFile,
  setDay,
} from "./log";

describe("cleanLog", () => {
  it("keeps valid days and drops everything else", () => {
    expect(cleanLog({ "2026-12-01": 50, "2026-12-02": "20", "2026-12-03": 0, nope: 10, "2026-12-04": -5 })).toEqual({
      "2026-12-01": 50,
      "2026-12-02": 20,
    });
    expect(cleanLog(null)).toEqual({});
  });
});

describe("addToDay", () => {
  it("adds, and removes the day when it returns to zero", () => {
    const one = addToDay({}, "2026-12-02", 10);
    expect(one).toEqual({ "2026-12-02": 10 });
    expect(addToDay(one, "2026-12-02", -10)).toEqual({});
    expect(addToDay({}, "2026-12-02", -10)).toEqual({});
  });
});

describe("setDay", () => {
  it("sets an exact count, rounding, and removes the day at zero or junk", () => {
    expect(setDay({}, "2026-12-02", 43)).toEqual({ "2026-12-02": 43 });
    expect(setDay({}, "2026-12-02", 10.6)).toEqual({ "2026-12-02": 11 });
    expect(setDay({ "2026-12-02": 43 }, "2026-12-02", 0)).toEqual({});
    expect(setDay({ "2026-12-01": 10 }, "2026-12-02", -5)).toEqual({ "2026-12-01": 10 });
    expect(setDay({ "2026-12-02": 43 }, "2026-12-02", NaN)).toEqual({});
  });
});

describe("mergeLogs", () => {
  it("prefers the file, except on days changed in this visit", () => {
    const file = { "2026-12-01": 50, "2026-12-02": 30 };
    const local = { "2026-12-02": 10, "2026-11-30": 20 };
    expect(mergeLogs(file, local, [])).toEqual({ "2026-11-30": 20, "2026-12-01": 50, "2026-12-02": 30 });
    expect(mergeLogs(file, local, ["2026-12-02"])).toEqual({ "2026-11-30": 20, "2026-12-01": 50, "2026-12-02": 10 });
    expect(mergeLogs(file, {}, ["2026-12-02"])).toEqual({ "2026-12-01": 50 });
  });
});

describe("frameIndex", () => {
  it("advances one frame per tap and holds on the last", () => {
    expect([0, 10, 50, 60, 70, 200].map((count) => frameIndex(count, 7))).toEqual([0, 1, 5, 6, 6, 6]);
  });
});

describe("monthView", () => {
  it("lays out December 2026", () => {
    const view = monthView({ "2026-12-01": 50, "2026-12-02": 20 }, 2026, 11, "2026-12-02");
    expect(view.leadingBlanks).toBe(2); // the 1st is a Tuesday
    expect(view.days).toHaveLength(31);
    expect(view).toMatchObject({ total: 70, activeDays: 2, max: 50 });
    expect(view.days[1]).toMatchObject({ day: 2, count: 20, isToday: true, isFuture: false });
    expect(view.days[2]).toMatchObject({ isToday: false, isFuture: true });
  });
});

describe("log file", () => {
  it("round-trips and rejects unreadable text", () => {
    const file = { log: { "2026-12-02": 20, "2026-12-01": 50 }, accountImported: true };
    const text = serializeLogFile(file);
    expect(text.indexOf("2026-12-01")).toBeLessThan(text.indexOf("2026-12-02"));
    expect(parseLogFile(text)).toEqual(file);
    expect(parseLogFile("not json")).toBeNull();
    expect(parseLogFile("{}")).toEqual({ log: {}, accountImported: false });
  });
});

describe("backup", () => {
  it("round-trips, and reads the desktop file and bare day maps", () => {
    const log = { "2026-12-01": 50, "2026-12-02": 20 };
    expect(parseImport(serializeExport(log))).toEqual(log);
    expect(parseImport(serializeLogFile({ log, accountImported: true }))).toEqual(log);
    expect(parseImport(JSON.stringify(log))).toEqual(log);
    expect(parseImport("not json")).toBeNull();
    expect(parseImport("{}")).toEqual({});
  });
});

describe("diffDays", () => {
  it("lists days whose counts differ, in order", () => {
    expect(
      diffDays({ "2026-12-01": 50, "2026-12-02": 20, "2026-12-04": 10 }, { "2026-12-01": 50, "2026-12-02": 30, "2026-12-03": 10 }),
    ).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
  });

  it("is empty for equal logs", () => {
    expect(diffDays({ "2026-12-01": 50 }, { "2026-12-01": 50 })).toEqual([]);
    expect(diffDays({}, {})).toEqual([]);
  });
});

describe("maxMerge", () => {
  it("keeps the higher count for each day", () => {
    expect(maxMerge({ "2026-12-01": 50, "2026-12-02": 20 }, { "2026-12-02": 30, "2026-12-03": 10 })).toEqual({
      "2026-12-01": 50,
      "2026-12-02": 30,
      "2026-12-03": 10,
    });
  });
});

describe("playBounce", () => {
  it("makes the canvas square even when only the width already matches", () => {
    // A fresh canvas is 300x150; at devicePixelRatio 2 the bounce runs at size 300.
    const canvas = document.createElement("canvas");
    playBounce(canvas, new Uint8ClampedArray(300 * 300), 300, () => undefined);
    expect([canvas.width, canvas.height]).toEqual([300, 300]);
  });
});

describe("renderBounce", () => {
  it("leaves the drawing untouched at rest and outside the cheek band", () => {
    const size = 20;
    const alpha = Uint8ClampedArray.from({ length: size * size }, (_, i) => (i * 37) % 256);
    const alphaOf = (out: Uint8ClampedArray) => Array.from(alpha, (_, i) => out[i * 4 + 3]);

    const rest = new Uint8ClampedArray(size * size * 4);
    renderBounce(rest, alpha, size, 0);
    expect(alphaOf(rest)).toEqual(Array.from(alpha));

    const moving = new Uint8ClampedArray(size * size * 4);
    renderBounce(moving, alpha, size, 0.08);
    const topRows = size * 4; // above the band
    expect(alphaOf(moving).slice(0, topRows)).toEqual(Array.from(alpha).slice(0, topRows));
    expect(alphaOf(moving)).not.toEqual(Array.from(alpha));
  });
});
